import { etat, etatFait, etatsNoeuds, repondre } from '@brainscan/moteur/moteur.ts';
import { lienEntre, refus, type Proposition } from '@brainscan/moteur/agent.ts';
import { parArticle, rechercher, suggerer, type Suggestion } from '@brainscan/moteur/recherche.ts';
import { creerRecu, versTrace, type Origine, type RecuTrace } from '@brainscan/moteur/rappel/index.ts';
import { DES_DOCUMENTS, type DonneesCerveau, type Fait, type Lien, type Noeud, type TypeNoeud } from '@brainscan/moteur/types.ts';
import { messageResponsable } from '#lib/assistant/reparation.ts';
import { equipe, responsables } from '#lib/responsables.ts';
import { annulable, appliquer, effets, inverse, type Entree } from './historique.ts';
import { creerRappel, PAR_IA, registreVide, type OptionsDecision } from './rappel.svelte.ts';
import { contexteAgent } from './contexte-agent.ts';
import type { Conseil, Echange, IA, Instantane, Onde, Suivi } from './types-session.ts';

export type { Approbation, Confirmation, Decision, Entree, Liaison, Modification, Renommage, Retour } from './historique.ts';
export type { OptionsDecision } from './rappel.svelte.ts';
export type * from './types-session.ts';
export type Session = ReturnType<typeof creerSession>;

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const vierge = (): Suivi => ({ transmis: [], signalements: [], sansReponse: [], usage: { questions: 0, parModele: 0, jetons: 0 } });
const texteErreur = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** One object for the panel: the Rappel slice's getters stay live, where a spread would read them once. */
const fusionner = <A extends object, B extends object>(a: A, b: B) =>
	Object.defineProperties(a, Object.getOwnPropertyDescriptors(b)) as A & B;

/**
 * The single place where state changes. The brain and the panel only read it and call its actions;
 * every rule lives in the engine. State stays in the visitor's browser: two visitors never collide.
 * Rappel is a slice of this one store, composed here around the same state.
 */
/** A question worth keeping as a gap in the documentation: two real words, no markup. « a » or pasted HTML is noise. */
export const vraieQuestion = (question: string) => !/[<>{}]/.test(question) && (question.match(/\p{L}{3,}/gu)?.length ?? 0) >= 2;

export function creerSession(donnees: DonneesCerveau, ia?: IA, corpus = 'nordia') {
	// No corpus ships real logs: the answers bundled with one, even a real one, are demo answers.
	const origine: Origine = 'synthetique';
	const recusInitiaux = () => donnees.recus.map((r) => versTrace(r, origine));
	// Raw state, replaced on every change: the 3D brain reads these lists and deep proxies would slow it down.
	let faits = $state.raw(copie(donnees.faits));
	let recus = $state.raw<RecuTrace[]>(recusInitiaux());
	let noeuds = $state.raw(copie(donnees.noeuds));
	let liens = $state.raw(copie(donnees.liens));
	let suivi = $state.raw(vierge());
	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let attente = $state(false);
	let message = $state<string | null>(null);
	let journal = $state.raw<Entree[]>([]);
	let conseil = $state.raw<Conseil | null>(null);
	/** What the visitor lets the agent apply without asking. Not saved: a reload asks again. */
	let autorise = $state.raw<Proposition['type'][]>([]);
	// Bumped on every restore: an answer or a draft still on its way belongs to the state left behind.
	let generation = 0;

	const section = (id: string) => {
		const s = donnees.sections.find((x) => x.id === id);
		if (!s) throw new Error(`Section inconnue : ${id}`);
		return s;
	};
	const leFait = (id: string) => {
		const f = faits.find((x) => x.id === id);
		if (!f) throw new Error(`Fait inconnu : ${id}`);
		return f;
	};
	const leLien = (source: string, cible: string) => {
		const l = liens.find((x) => x.source === source && x.cible === cible);
		if (!l) throw new Error(`Lien inconnu : ${source} → ${cible}`);
		// A page stating a fact comes from the documents: it changes by re-importing them, not by hand.
		if (l.type === 'enonce') throw new Error('Un lien tiré des documents ne se modifie pas à la main');
		return l;
	};

	const rappel = creerRappel({
		donnees,
		corpus,
		rediger: ia && ((fait, s, verite) => ia.rediger(fait, s, verite)),
		faits: () => faits,
		recus: () => recus,
		journal: () => journal,
		choisi: () => faitChoisi,
		generation: () => generation,
		leFait,
		section,
		dire: (m) => (message = m),
		journaliserApprobation(incident, corrections) {
			journal = [...journal, {
				...entete('visiteur', ''), type: 'approbation', fait: incident.fait, sujet: leFait(incident.fait).sujet,
				incident: incident.id, corrections: corrections.map((c) => c.id),
				pages: corrections.flatMap((c) => c.cible.type === 'page' ? [c.cible.section] : []),
				personnes: corrections.flatMap((c) => c.cible.type === 'personne' ? [c.id] : [])
			}];
		}
	});

	/** A human acted on this fact: what was waiting for one (a flag, a note to its owners) is settled. */
	const classer = (faitId: string) => {
		suivi = {
			...suivi,
			transmis: suivi.transmis.filter((id) => id !== faitId),
			signalements: suivi.signalements.filter((s) => s.fait !== faitId)
		};
	};

	const entete = (par: string, note: string) => ({ id: `D-${journal.length + 1}`, par, date: new Date().toISOString(), note: note.trim() });
	/**
	 * The one way the graph changes: apply an entry, keep it in the journal, then move the screen to what changed.
	 * Rappel follows every value the entry sets or takes back, a return or an undo included: a new value opens an incident
	 * first (if Rappel refuses it, nothing is recorded); a value taken back makes its undelivered repairs obsolete.
	 * Resolves once the notes to people are drafted.
	 */
	function faire(e: Entree, options?: OptionsDecision, horsLigne = false) {
		if ('corrections' in e && !rappel.cycle.rejouerApprobation(e)) {
			message = 'Cette approbation ne correspond plus aux corrections en attente.';
			return;
		}
		if (e.type === 'reouverture') {
			const { fait } = e;
			const ouvert = rappel.actions.incidentsActifs.find((i) => i.fait === fait);
			if (ouvert) e = { ...e, incidentRetire: ouvert.id };
		}
		const g = appliquer({ faits, noeuds, liens }, e, recus);
		const avant = (id: string) => faits.find((f) => f.id === id)?.verite ?? null;
		const changes = g.faits.filter((f) => f.verite !== avant(f.id));
		const poses = changes.filter((f) => f.verite !== null);
		const annuleRetour = e.type === 'retour' && e.annule ? e.incidentsRetires ?? [] : [];
		if (e.type === 'retour') {
			e = { ...e, incidentsRetires: rappel.actions.incidentsActifs.filter((i) => changes.some((f) => f.id === i.fait))
				.map(({ fait, id }) => ({ fait, id })) };
		}
		// A value chosen here is this entry's; one an undo or a return brings back is re-applied by whoever did it.
		const ligne = (f: Fait) => ({ id: e.id, par: e.par, date: e.date, fait: f.id, valeur: f.verite! });
		const direct = (f: Fait) => e.type === 'choix' && !e.annule && e.fait === f.id;
		for (const f of poses) if (!rappel.cycle.ouvrir(ligne(f), direct(f) ? options : rappel.cycle.optionsDe(f.id, f.verite!))) return;
		for (const f of changes) if (f.verite === null) rappel.cycle.rouvrir(f.id, e.id);

		({ faits, noeuds, liens } = g);
		journal = [...journal, e];
		if ('fait' in e) {
			selection = e.fait;
			onde = e.type === 'choix' ? 'reparation' : null;
			if (e.type === 'choix') classer(e.fait);
			// An answer on screen about this fact (a refusal, or the value just taken back) is no longer true.
			if (echange?.fait?.id === e.fait) echange = null;
		} else if ('noeud' in e) selection = e.type === 'ajout' ? e.noeud.id : selection === e.noeud.id ? null : selection;
		else if ('annulees' in e) {
			selection = null;
			echange = null;
			onde = null;
		}
		if (e.type === 'choix' && e.annule && e.incidentRetire) rappel.cycle.reporterApprobations(e.fait, e.incidentRetire);
		if (e.type === 'retour') {
			for (const { fait, id } of annuleRetour) {
				if (poses.some((f) => f.id === fait)) rappel.cycle.reporterApprobations(fait, id);
			}
			for (const effet of effets(e)) {
				if ('corrections' in effet && !changes.some((f) => f.id === effet.fait)) rappel.cycle.rejouerApprobation(effet);
			}
		}
		const brouillons = poses.map((f) => rappel.cycle.preparer(f.id, horsLigne));
		return brouillons.length ? Promise.all(brouillons).then(() => undefined) : undefined;
	}
	const decision = (type: 'choix' | 'reouverture', fait: Fait, valeur: string, par: string, note: string): Entree => {
		const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
		return { ...entete(par, note), type, fait: fait.id, sujet: fait.sujet, valeur, unite: fait.unite, ecartees: valeurs.filter((v) => v !== valeur) };
	};

	/** Choose a value: by hand, by an applied proposal, or by the AI alone where the visitor allows it. */
	const choisir = (faitId: string, valeur: string, par = 'visiteur', note = '', options?: OptionsDecision, horsLigne = false) =>
		faire(decision('choix', leFait(faitId), valeur, par, note), options, horsLigne);
	/** Undo a choice: the fact is in conflict again, and whatever its repair had not delivered yet becomes obsolete. */
	function rouvrir(faitId: string, par = 'visiteur', note = '') {
		const fait = leFait(faitId);
		if (fait.verite === null) throw new Error(`Fait ${faitId} : aucune valeur choisie à rouvrir`);
		void faire(decision('reouverture', fait, fait.verite, par, note));
	}
	/** Remove a hand-made node and its links. Pages and facts follow the documents: they cannot be removed here. */
	function supprimer(id: string, par = 'visiteur', note = '') {
		const noeud = noeuds.find((n) => n.id === id);
		if (!noeud) throw new Error(`Nœud inconnu : ${id}`);
		if (DES_DOCUMENTS.includes(noeud.type)) throw new Error('Une page ou un fait vient des documents : il change en les réimportant');
		void faire({ ...entete(par, note), type: 'suppression', noeud, liens: liens.filter((l) => l.source === id || l.cible === id) });
	}
	/** A link drawn by hand between two nodes. Already linked, or the same node twice: nothing happens. */
	function lier(source: string, cible: string, raison?: string, par = 'visiteur', note = '') {
		const deja = liens.some((l) => (l.source === source && l.cible === cible) || (l.source === cible && l.cible === source));
		if (source === cible || deja) return;
		void faire({ ...entete(par, note), type: 'liaison', lien: { source, cible, type: 'depend', valide: true, raison } });
	}
	/**
	 * Add a node by hand. Its links to what exists are proposed from shared words, each with its reason,
	 * and wait for a human to validate them. It is placed next to its closest neighbour.
	 */
	function ajouter(type: TypeNoeud, libelle: string, par = 'visiteur', note = '', choisis?: Suggestion[]) {
		const nom = libelle.trim();
		if (!nom) throw new Error('Un nœud a besoin d’un libellé');
		if (DES_DOCUMENTS.includes(type)) throw new Error('Une page ou un fait vient des documents : importez-les');
		const id = `N-${crypto.randomUUID().slice(0, 8)}`;
		// Links a human already approved (an applied proposal) arrive valid; guessed ones wait.
		const idees = choisis ?? suggerer(nom, { noeuds, liens, sections: donnees.sections });
		const proche = noeuds.find((n) => n.id === idees[0]?.noeud);
		const pres = (v = 0) => v + (Math.random() - 0.5) * 30;
		const noeud: Noeud = { id, type, libelle: nom, domaine: proche?.domaine ?? 'autre', x: pres(proche?.x), y: pres(proche?.y), z: pres(proche?.z) };
		const nouveaux: Lien[] = idees.map((i) => ({ source: id, cible: i.noeud, type: 'depend', valide: !!choisis, raison: i.raison }));
		void faire({ ...entete(par, note), type: 'ajout', noeud, liens: nouveaux });
		return id;
	}
	const refuser = (p: Proposition) => refus({ noeuds, liens, faits, sections: donnees.sections }, p);
	/** Apply a proposal: through the same actions, and the same journal, as a change by hand. `par` is who decided. */
	function appliquerProposition(p: Proposition, par: 'visiteur' | typeof PAR_IA = 'visiteur') {
		const pourquoi = refuser(p);
		if (pourquoi) throw new Error(pourquoi);
		const note = par === PAR_IA ? `autorisée : ${p.raison}` : `proposé par l’IA : ${p.raison}`;
		if (p.type === 'ajout') ajouter(p.genre, p.libelle, par, note, p.liens.map((noeud) => ({ noeud, raison: p.raison })));
		else if (p.type === 'lien') lier(p.source, p.cible, p.raison, par, note);
		else if (p.type === 'suppression') supprimer(p.noeud, par, note);
		else if (p.type === 'retrait') {
			const lien = lienEntre({ liens }, p.source, p.cible)!;
			void faire({ ...entete(par, note), type: 'deliaison', lien });
		} else void choisir(p.fait, p.valeur, par, note);
	}

	/** Back to a state kept earlier (a save, an import, the end of the tour). What was on screen belonged to the state being left: it goes. */
	function restaurer(i: Instantane) {
		generation++;
		({ faits, recus, noeuds, liens, journal, suivi } = i);
		rappel.cycle.restaurer(i.registre);
		selection = null;
		chemin = [];
		onde = null;
		echange = null;
		message = null;
		attente = false;
	}

	const faitChoisi = $derived(
		faits.find((f) => f.id === selection) ?? faits.find((f) => f.enonces.some((e) => e.section === selection)) ?? null
	);
	const etats = $derived.by(() => {
		const etats = etatsNoeuds({ noeuds }, faits, recus, rappel.actions.approuve);
		// A fact whose receipts still wait for a human review is not repaired yet, whatever the engine's counts say.
		for (const id of rappel.revues()) if (etats[id] === 'accorde') etats[id] = 'desynchronise';
		return etats;
	});

	const peutAnnuler = (e: Entree) => annulable(journal, e) &&
		(!('corrections' in e) || rappel.cycle.modifiable(inverse(e) as typeof e));

	const coeur = {
		donnees,
		/** Name of the connected model, or null when the session runs without AI. */
		modele: ia?.nom ?? null,
		section,
		get faits() { return faits; },
		get recus() { return recus; },
		get noeuds() { return noeuds; },
		get liens() { return liens; },
		get selection() { return selection; },
		get chemin() { return chemin; },
		get onde() { return onde; },
		get echange() { return echange; },
		get attente() { return attente; },
		get message() { return message; },
		/** Every change of this session, oldest first. */
		get journal() { return journal; },
		get conseil() { return conseil; },
		get autorise() { return autorise; },
		get instantane(): Instantane {
			return { faits, recus, noeuds, liens, registre: rappel.actions.registre, journal, suivi };
		},
		restaurer,
		annulable: peutAnnuler,
		annuler(id: string, par = 'visiteur') {
			const e = journal.find((x) => x.id === id);
			if (!e || !peutAnnuler(e)) throw new Error(`${id} ne peut plus être annulé`);
			return faire({ ...inverse(e), ...entete(par, `annule ${id}`), annule: id });
		},
		/** Back to the moment before this entry. Nothing is erased: the return is one more entry, which can be undone. */
		revenir(id: string, par = 'visiteur') {
			const i = journal.findIndex((x) => x.id === id);
			if (i < 0) throw new Error(`Entrée inconnue : ${id}`);
			// shortcut: a return keeps copies of the entries it undoes, so saves grow with back-and-forth; fine at a session's scale.
			return faire({ ...entete(par, ''), type: 'retour', vers: id, annulees: journal.slice(i) });
		},
		get faitChoisi() { return faitChoisi; },
		get noeudChoisi() { return noeuds.find((n) => n.id === selection) ?? null; },
		get compteurs() {
			const approuve = rappel.actions.approuve;
			const c = etat(faits, recus, approuve);
			const revues = rappel.revues();
			const supplement = faits.filter((f) => revues.includes(f.id) && etatFait(f, recus, approuve) === 'accorde').length;
			return { ...c, accordes: c.accordes - supplement, desynchronises: c.desynchronises + supplement };
		},
		get etats() { return etats; },
		get suivi() { return suivi; },
		/** The team that owns a page, or null: read from the brain's links, which the visitor can change. */
		equipe: (sectionId: string) => equipe(sectionId, { noeuds, liens }),
		/** The teams that can decide on a fact: those owning a page that states it. */
		responsables: (fait: Fait) => responsables(fait, { noeuds, liens }),
		signale: (faitId: string) => suivi.signalements.some((s) => s.fait === faitId),
		/** The simulated notes to the teams that must decide or check, one per fact handed over. */
		get transmissions() {
			return suivi.transmis
				.map((id) => {
					const fait = leFait(id);
					const signalee = suivi.signalements.find((s) => s.fait === id)?.valeur ?? null;
					return { fait, equipes: responsables(fait, { noeuds, liens }), texte: messageResponsable(fait, signalee, fait.enonces.map((e) => section(e.section))) };
				})
				// A team removed from the brain by hand leaves nobody to write to.
				.filter((t) => t.equipes.length);
		},

		selectionner(id: string | null) {
			selection = id;
		},
		scanner() {
			onde = 'scan';
		},
		trancher: choisir,
		rouvrir,
		/** Hand a fact to the teams that own its pages. Simulated: the note shows in the outbox, nothing is sent. */
		transmettre(faitId: string) {
			if (!responsables(leFait(faitId), { noeuds, liens }).length) throw new Error(`Fait ${faitId} : aucune équipe responsable connue`);
			if (!suivi.transmis.includes(faitId)) suivi = { ...suivi, transmis: [...suivi.transmis, faitId] };
		},
		/** Someone says the answer just given is wrong. The assistant keeps the documents' value, marked as flagged, until a human checks. */
		signaler() {
			const { fait, reponse, question } = echange ?? {};
			if (!fait || !question || !reponse || !('valeur' in reponse)) throw new Error('Rien à signaler : aucune valeur donnée');
			if (suivi.signalements.some((s) => s.fait === fait.id)) return;
			suivi = { ...suivi, signalements: [...suivi.signalements, { fait: fait.id, question, valeur: reponse.valeur, date: aujourdhui() }] };
		},
		/**
		 * A human checked the value and it holds: a flagged answer, or a value the AI chose alone. The flag goes;
		 * a choice by the AI gets a confirmation in the journal, which frees its repairs. Undoing it locks them again.
		 */
		confirmer(faitId: string, par = 'visiteur') {
			const fait = leFait(faitId);
			const reponse = repondre(fait, donnees.sections);
			if ('refus' in reponse) throw new Error(`Fait ${faitId} : en conflit, il faut d'abord choisir une valeur`);
			if (fait.verite === null) return choisir(faitId, reponse.valeur, par, 'réponse signalée, puis vérifiée');
			const parIA = rappel.actions.aConfirmer(faitId);
			if (parIA) void faire({ ...entete(par, ''), type: 'confirmation', fait: faitId, sujet: fait.sujet, valeur: fait.verite, unite: fait.unite, decision: parIA });
			classer(faitId);
		},
		/** A question with no answer has been dealt with (a page was written, or it was not a real question). */
		oublierQuestion(question: string) {
			suivi = { ...suivi, sansReponse: suivi.sansReponse.filter((q) => q.question !== question) };
		},
		/**
		 * Ask the assistant. With a model, the model finds the fact: on vague questions it was right more often, and wrong far
		 * less, than the word search (our 39 test questions: 36 right and 1 wrong, against 33 and 5). The search answers without
		 * a model, offline (the demo tour, a known fact), or when the model fails, the outage on screen.
		 * Either way the value comes from the engine. A given value leaves a traced receipt; a refusal or a miss leaves none.
		 */
		async demander(question: string, destinataire = 'visiteur', via = 'assistant intégré', horsLigne = false) {
			const courante = generation;
			const recherche = () => rechercher(question, { noeuds, faits }).faits[0] ?? null;
			let id: string | null = null;
			let par: Echange['par'] = 'recherche';
			let enPanne: string | null = null;
			let jetons = 0;
			// An article named by its number is an exact lookup: no model needed, and none could do better.
			const article = parArticle(question, { noeuds, faits });
			if (!ia || horsLigne || article.length) id = recherche();
			else {
				attente = true;
				try {
					({ fait: id, jetons } = await ia.router(question));
					par = 'ia';
				} catch (e) {
					enPanne = texteErreur(e);
					id = recherche();
				} finally {
					if (courante === generation) attente = false;
				}
			}

			if (courante !== generation) return;
			const fait = faits.find((f) => f.id === id) ?? null;
			const reponse = fait ? repondre(fait, donnees.sections) : null;
			let recu: string | null = null;
			if (fait && reponse) {
				try {
					const trace = creerRecu({ question, fait, reponse, destinataire, via, date: new Date().toISOString(), origine: 'session' }, recus, donnees.sections);
					if (trace) {
						recus = [...recus, trace];
						recu = trace.id;
					}
				} catch (e) {
					message = texteErreur(e);
					return;
				}
			}
			message = null;
			chemin = fait ? [...fait.enonces.map((e) => e.section), fait.id] : [];
			if (fait) selection = fait.id;
			// A miss, not an outage: the question itself is what the documentation lacks.
			const deja = suivi.sansReponse.find((q) => q.question.toLowerCase() === question.toLowerCase());
			const manque = fait || enPanne || !vraieQuestion(question) ? [] : [{ question: deja?.question ?? question, fois: (deja?.fois ?? 0) + 1 }];
			suivi = {
				...suivi,
				sansReponse: manque.length ? [...suivi.sansReponse.filter((q) => q !== deja), ...manque] : suivi.sansReponse,
				usage: {
					questions: suivi.usage.questions + 1,
					parModele: suivi.usage.parModele + (par === 'ia' ? 1 : 0),
					jetons: suivi.usage.jetons + jetons
				}
			};
			echange = { question, fait, reponse, par, jetons, recu, panne: enPanne, autres: faits.filter((f) => f !== fait && article.includes(f.id)) };
		},

		renommer(id: string, libelle: string) {
			const noeud = noeuds.find((n) => n.id === id);
			if (!noeud) throw new Error(`Nœud inconnu : ${id}`);
			if (!libelle.trim()) throw new Error('Un nœud doit garder un libellé');
			if (libelle.trim() !== noeud.libelle) void faire({ ...entete('visiteur', ''), type: 'renommage', cible: id, avant: noeud.libelle, apres: libelle.trim() });
		},
		lier,
		validerLien(source: string, cible: string) {
			void faire({ ...entete('visiteur', ''), type: 'validation', lien: leLien(source, cible) });
		},
		ajouter,
		supprimer,
		supprimerLien(source: string, cible: string) {
			void faire({ ...entete('visiteur', ''), type: 'deliaison', lien: leLien(source, cible) });
		},

		/** Let the agent apply one kind of change by itself, or take that back. */
		autoriser(type: Proposition['type'], oui: boolean) {
			autorise = oui ? [...new Set([...autorise, type])] : autorise.filter((t) => t !== type);
		},
		/** Ask the agent. It reads the brain as it is now; what it may do alone applies at once, the rest waits for a click. */
		async consulter(consigne: string) {
			if (!ia) throw new Error('Aucun modèle branché : l’agent est indisponible');
			attente = true;
			conseil = { consigne, texte: '', propositions: [], panne: null, appliquees: [] };
			try {
				const contexte = contexteAgent(rappel.actions.incidentsActifs, recus);
				const faitsAgent = faits.map((f) => ({ ...f, tranche_par: null }));
				conseil = { ...conseil, ...(await ia.agir(consigne, { noeuds, liens, faits: faitsAgent }, contexte)) };
			} catch (e) {
				conseil = { ...conseil, panne: texteErreur(e) };
			} finally {
				attente = false;
			}
			// One at a time and checked again: an earlier proposal may have made a later one stale.
			for (const p of conseil.propositions)
				if (autorise.includes(p.type) && !refuser(p)) {
					appliquerProposition(p, PAR_IA);
					conseil = { ...conseil, appliquees: [...conseil.appliquees, p] };
				}
		},
		/** Why a proposal no longer fits the brain as it is now, or null. */
		refus: refuser,
		appliquer: appliquerProposition,

		remettreAZero() {
			restaurer({
				faits: copie(donnees.faits),
				recus: recusInitiaux(),
				noeuds: copie(donnees.noeuds),
				liens: copie(donnees.liens),
				registre: registreVide(),
				journal: [],
				suivi: vierge()
			});
			conseil = null;
		}
	};

	return fusionner(coeur, rappel.actions);
}
