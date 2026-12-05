import { etat, etatFait, etatsNoeuds, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { refus, type Proposition } from '@brainscan/moteur/agent.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import { creerRecu, versTrace, type Origine, type RecuTrace, type RegistreRappel } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau, Fait, Lien, Noeud, Reponse } from '@brainscan/moteur/types.ts';
import { messageResponsable } from '#lib/assistant/reparation.ts';
import { equipe, responsables } from '#lib/responsables.ts';
import { copie, creerEdition } from './edition.svelte.ts';
import { creerRappel, registreVide, type OptionsDecision } from './rappel.svelte.ts';

export type { OptionsDecision } from './rappel.svelte.ts';
/** One question asked to the assistant. `fait: null` = nothing in the brain matches. */
export type Echange = {
	question: string;
	fait: Fait | null;
	reponse: Reponse | null;
	par: 'recherche' | 'ia';
	/** Tokens the model used to find the fact; 0 when the search found it alone. */
	jetons: number;
	recu: string | null;
	panne: string | null;
};
/** What the session asks a model. Left out, everything still works, without free-form routing or rewording. */
export type IA = {
	nom: string;
	router(question: string): Promise<{ fait: string | null; jetons: number }>;
	rediger(fait: string, section: string, verite: string): Promise<string>;
	agir(consigne: string, etat: Pick<DonneesCerveau, 'noeuds' | 'liens' | 'faits'>): Promise<{ texte: string; propositions: Proposition[] }>;
};
/** What the agent answered to one request: its summary and its proposals, none applied yet. */
export type Conseil = { consigne: string; texte: string; propositions: Proposition[]; panne: string | null };
export type Onde = 'scan' | 'reparation' | null;
/** One line of the decision journal: a value chosen for a fact, or a choice reopened. Never edited, only added. */
export type Decision = {
	id: string;
	type: 'choix' | 'reouverture';
	fait: string;
	sujet: string;
	valeur: string;
	unite: string;
	ecartees: string[];
	par: string;
	date: string;
	note: string;
};
/** A node added or removed by hand, with the links that came or went with it. */
export type Modification = {
	id: string;
	type: 'ajout' | 'suppression';
	noeud: Noeud;
	liens: Lien[];
	par: string;
	date: string;
	note: string;
};
export type Entree = Decision | Modification;
/** What the visit leaves to follow up, beside the engine's own states. */
export type Suivi = {
	/** Facts handed to the teams that own their pages. */
	transmis: string[];
	/** Answers someone flagged as wrong: each waits for a human to confirm the value or have the page fixed. */
	signalements: { fait: string; question: string; valeur: string; date: string }[];
	/** Questions nothing in the brain answers: gaps in the documentation. */
	sansReponse: { question: string; fois: number }[];
	/** How the answers were found: counted, so the frugal path is shown and not claimed. */
	usage: { questions: number; parModele: number; jetons: number };
};
/** Everything a visitor changed: what a reload or an export must bring back. Approvals live in the Rappel registry. */
export type Instantane = {
	faits: Fait[];
	recus: RecuTrace[];
	noeuds: Noeud[];
	liens: Lien[];
	registre: RegistreRappel;
	journal: Entree[];
	suivi: Suivi;
};
export type Session = ReturnType<typeof creerSession>;
const sujetDe = (e: Entree) => ('noeud' in e ? e.noeud.id : e.fait);

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const vierge = (): Suivi => ({ transmis: [], signalements: [], sansReponse: [], usage: { questions: 0, parModele: 0, jetons: 0 } });
const texteErreur = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** One object for the panel: the slices' getters stay live, where a spread would read them once. */
const fusionner = <A extends object, B extends object>(a: A, b: B) =>
	Object.defineProperties(a, Object.getOwnPropertyDescriptors(b)) as A & B;

/**
 * The single place where state changes. The brain and the panel only read it and call its actions;
 * every rule lives in the engine. State stays in the visitor's browser: two visitors never collide.
 * Graph editing and Rappel are slices of this one store, composed here around the same state.
 */
export function creerSession(donnees: DonneesCerveau, ia?: IA) {
	const origine: Origine = donnees.fictif ? 'synthetique' : 'importe';
	const recusInitiaux = () => donnees.recus.map((r) => versTrace(r, origine));
	// Raw state, replaced on every change: the 3D brain reads these lists and deep proxies would slow it down.
	let faits = $state.raw(copie(donnees.faits));
	let recus = $state.raw<RecuTrace[]>(recusInitiaux());
	let suivi = $state.raw(vierge());
	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let attente = $state(false);
	let message = $state<string | null>(null);
	let journal = $state.raw<Entree[]>([]);
	let conseil = $state.raw<Conseil | null>(null);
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

	const inscrire = (e: Entree) => (journal = [...journal, e]);
	const entete = (par: string, note: string) => ({ id: `D-${journal.length + 1}`, par, date: new Date().toISOString(), note: note.trim() });
	const ligne = (type: Decision['type'], fait: Fait, valeur: string, par: string, note: string): Decision => {
		const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
		return { ...entete(par, note), type, fait: fait.id, sujet: fait.sujet, valeur, unite: fait.unite, ecartees: valeurs.filter((v) => v !== valeur) };
	};

	const edition = creerEdition({
		donnees,
		selection: () => selection,
		selectionner: (id) => (selection = id),
		noter: (m) => inscrire({ ...entete(m.par, m.note), ...m, note: m.note.trim() })
	});
	const rappel = creerRappel({
		donnees,
		rediger: ia && ((fait, s, verite) => ia.rediger(fait, s, verite)),
		faits: () => faits,
		recus: () => recus,
		choisi: () => faitChoisi,
		generation: () => generation,
		leFait,
		section,
		dire: (m) => (message = m)
	});
	const noeuds = () => edition.actions.noeuds;
	const liens = () => edition.actions.liens;

	/** A human acted on this fact: what was waiting for one (a flag, a note to its owners) is settled. */
	const classer = (faitId: string) => {
		suivi = {
			...suivi,
			transmis: suivi.transmis.filter((id) => id !== faitId),
			signalements: suivi.signalements.filter((s) => s.fait !== faitId)
		};
	};

	/**
	 * The one way a value gets chosen: by hand, by undoing a reopening, by confirming a flag, or by an applied proposal.
	 * Rappel opens its incident first; if it refuses, nothing is recorded. Resolves once the notes to people are drafted.
	 */
	function choisir(faitId: string, valeur: string, par = 'visiteur', note = '', options?: OptionsDecision) {
		const decide = trancher(leFait(faitId), valeur, par, recus).fait;
		const d = ligne('choix', decide, valeur, par, note);
		if (!rappel.cycle.ouvrir(d, options)) return;
		inscrire(d);
		faits = faits.map((f) => (f.id === faitId ? decide : f));
		selection = faitId;
		onde = 'reparation';
		classer(faitId);
		// An earlier refusal on this fact is no longer true.
		if (echange?.fait?.id === faitId) echange = null;
		return rappel.cycle.preparer(faitId);
	}
	/** Undo a choice: the fact is in conflict again, and whatever its repair had not delivered yet becomes obsolete. */
	function rouvrir(faitId: string, par = 'visiteur', note = '') {
		const fait = leFait(faitId);
		if (fait.verite === null) throw new Error(`Fait ${faitId} : aucune valeur choisie à rouvrir`);
		const d = ligne('reouverture', fait, fait.verite, par, note);
		rappel.cycle.rouvrir(faitId, d.id);
		inscrire(d);
		faits = faits.map((f) => (f.id === faitId ? { ...f, verite: null, tranche_par: null } : f));
		selection = faitId;
		onde = null;
		// The answer on screen gave the value just taken back.
		if (echange?.fait?.id === faitId) echange = null;
	}
	/** Back to a state kept earlier (a save, an import, the end of the tour). What was on screen belonged to the state being left: it goes. */
	function restaurer(i: Instantane) {
		generation++;
		({ faits, recus, journal, suivi } = i);
		edition.restaurer(i.noeuds, i.liens);
		rappel.cycle.restaurer(i.registre);
		selection = null;
		chemin = [];
		onde = null;
		echange = null;
		message = null;
		attente = false;
	}
	const refuser = (p: Proposition) => refus({ noeuds: noeuds(), liens: liens(), faits, sections: donnees.sections }, p);

	const faitChoisi = $derived(
		faits.find((f) => f.id === selection) ?? faits.find((f) => f.enonces.some((e) => e.section === selection)) ?? null
	);
	const etats = $derived.by(() => {
		const etats = etatsNoeuds({ noeuds: noeuds() }, faits, recus, rappel.actions.approuve);
		// A fact whose receipts still wait for a human review is not repaired yet, whatever the engine's counts say.
		for (const id of rappel.revues()) if (etats[id] === 'accorde') etats[id] = 'desynchronise';
		return etats;
	});

	const coeur = {
		donnees,
		/** Name of the connected model, or null when the session runs without AI. */
		modele: ia?.nom ?? null,
		section,
		get faits() { return faits; },
		get recus() { return recus; },
		get selection() { return selection; },
		get chemin() { return chemin; },
		get onde() { return onde; },
		get echange() { return echange; },
		get attente() { return attente; },
		get message() { return message; },
		/** Every decision and graph change of this session, oldest first. */
		get journal() { return journal; },
		get conseil() { return conseil; },
		get instantane(): Instantane {
			return { faits, recus, noeuds: noeuds(), liens: liens(), registre: rappel.actions.registre, journal, suivi };
		},
		restaurer,
		/** Only the latest line about a fact or a node can be undone: the state still matches it. */
		annulable(e: Entree) {
			return journal.findLast((x) => sujetDe(x) === sujetDe(e)) === e;
		},
		annuler(id: string, par = 'visiteur') {
			const e = journal.find((x) => x.id === id);
			if (!e || journal.findLast((x) => sujetDe(x) === sujetDe(e)) !== e) throw new Error(`${id} ne peut plus être annulé`);
			const note = `annule ${e.id}`;
			if (!('noeud' in e)) {
				if (e.type === 'choix') rouvrir(e.fait, par, note);
				else void choisir(e.fait, e.valeur, par, note, rappel.cycle.optionsDe(e.fait, e.valeur));
			} else if (e.type === 'ajout') edition.actions.supprimer(e.noeud.id, par, note);
			else edition.retablir(e, par, note);
		},
		get faitChoisi() { return faitChoisi; },
		get noeudChoisi() { return noeuds().find((n) => n.id === selection) ?? null; },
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
		equipe: (sectionId: string) => equipe(sectionId, { noeuds: noeuds(), liens: liens() }),
		/** The teams that can decide on a fact: those owning a page that states it. */
		responsables: (fait: Fait) => responsables(fait, { noeuds: noeuds(), liens: liens() }),
		signale: (faitId: string) => suivi.signalements.some((s) => s.fait === faitId),
		/** The simulated notes to the teams that must decide or check, one per fact handed over. */
		get transmissions() {
			return suivi.transmis
				.map((id) => {
					const fait = leFait(id);
					const signalee = suivi.signalements.find((s) => s.fait === id)?.valeur ?? null;
					return {
						fait,
						equipes: responsables(fait, { noeuds: noeuds(), liens: liens() }),
						texte: messageResponsable(fait, signalee, fait.enonces.map((e) => section(e.section)))
					};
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
			if (!responsables(leFait(faitId), { noeuds: noeuds(), liens: liens() }).length) throw new Error(`Fait ${faitId} : aucune équipe responsable connue`);
			if (!suivi.transmis.includes(faitId)) suivi = { ...suivi, transmis: [...suivi.transmis, faitId] };
		},
		/** Someone says the answer just given is wrong. The assistant keeps the documents' value, marked as flagged, until a human checks. */
		signaler() {
			const { fait, reponse, question } = echange ?? {};
			if (!fait || !question || !reponse || !('valeur' in reponse)) throw new Error('Rien à signaler : aucune valeur donnée');
			if (suivi.signalements.some((s) => s.fait === fait.id)) return;
			suivi = {
				...suivi,
				signalements: [...suivi.signalements, { fait: fait.id, question, valeur: reponse.valeur, date: aujourdhui() }]
			};
		},
		/** A human checked a flagged answer and the value holds: the flag goes, and the check is kept in the journal like any decision. */
		confirmer(faitId: string, par = 'visiteur') {
			const fait = leFait(faitId);
			const reponse = repondre(fait, donnees.sections);
			if ('refus' in reponse) throw new Error(`Fait ${faitId} : en conflit, il faut d'abord choisir une valeur`);
			if (fait.verite === null) void choisir(faitId, reponse.valeur, par, 'réponse signalée, puis vérifiée');
			else classer(faitId);
		},
		/** A question with no answer has been dealt with (a page was written, or it was not a real question). */
		oublierQuestion(question: string) {
			suivi = { ...suivi, sansReponse: suivi.sansReponse.filter((q) => q.question !== question) };
		},
		/**
		 * Ask the assistant. The search finds the fact; a model is asked only when the search finds nothing.
		 * Either way the value comes from the engine. A given value leaves a traced receipt; a refusal or a miss leaves none.
		 */
		async demander(question: string, destinataire = 'visiteur', via = 'assistant intégré') {
			const courante = generation;
			const trouve = rechercher(question, { noeuds: noeuds(), faits });
			let id: string | null = trouve.faits[0] ?? null;
			let par: Echange['par'] = 'recherche';
			let enPanne: string | null = null;
			let jetons = 0;
			if (!id && ia) {
				attente = true;
				try {
					({ fait: id, jetons } = await ia.router(question));
					par = 'ia';
				} catch (e) {
					enPanne = texteErreur(e);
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
					const trace = creerRecu({
						question, fait, reponse, destinataire, via, date: new Date().toISOString(), origine: 'session'
					}, recus, donnees.sections);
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
			const manque = fait || enPanne ? [] : [{ question: deja?.question ?? question, fois: (deja?.fois ?? 0) + 1 }];
			suivi = {
				...suivi,
				sansReponse: manque.length ? [...suivi.sansReponse.filter((q) => q !== deja), ...manque] : suivi.sansReponse,
				usage: {
					questions: suivi.usage.questions + 1,
					parModele: suivi.usage.parModele + (par === 'ia' ? 1 : 0),
					jetons: suivi.usage.jetons + jetons
				}
			};
			echange = { question, fait, reponse, par, jetons, recu, panne: enPanne };
		},

		/** Ask the agent. It reads the brain as it is now and only proposes: nothing changes until `appliquer`. */
		async consulter(consigne: string) {
			if (!ia) throw new Error('Aucun modèle branché : l’agent est indisponible');
			attente = true;
			conseil = { consigne, texte: '', propositions: [], panne: null };
			try {
				conseil = { ...conseil, ...(await ia.agir(consigne, { noeuds: noeuds(), liens: liens(), faits })) };
			} catch (e) {
				conseil = { ...conseil, panne: texteErreur(e) };
			} finally {
				attente = false;
			}
		},
		/** Why a proposal no longer fits the brain as it is now, or null. */
		refus: refuser,
		/** One click: the human applies a proposal. It goes through the same actions, and the same journal, as a change by hand. */
		appliquer(p: Proposition) {
			const pourquoi = refuser(p);
			if (pourquoi) throw new Error(pourquoi);
			const note = `proposé par l’IA : ${p.raison}`;
			if (p.type === 'ajout') edition.actions.ajouter(p.genre, p.libelle, 'visiteur', note, p.liens.map((noeud) => ({ noeud, raison: p.raison })));
			else if (p.type === 'lien') edition.actions.lier(p.source, p.cible, p.raison);
			else if (p.type === 'suppression') edition.actions.supprimer(p.noeud, 'visiteur', note);
			else void choisir(p.fait, p.valeur, 'visiteur', note);
		},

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

	return fusionner(fusionner(coeur, edition.actions), rappel.actions);
}
