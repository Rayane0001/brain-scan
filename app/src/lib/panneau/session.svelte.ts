import { clePage, etat, etatsNoeuds, reparation, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { Approbations, DonneesCerveau, Fait, Reponse } from '@brainscan/moteur/types.ts';
import { correctionValide, corrigerPassage, messageRappel, messageResponsable } from '#lib/assistant/reparation.ts';
import { equipe, responsables } from '#lib/responsables.ts';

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
};
export type Onde = 'scan' | 'reparation' | null;
/** What a reload must bring back: what the visitor decided and changed, not what is on screen. */
export type Instantane = Pick<DonneesCerveau, 'faits' | 'recus' | 'noeuds' | 'liens'> & {
	approuve: Approbations;
	redigees: Record<string, string>;
	suivi: Suivi;
};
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
export type Session = ReturnType<typeof creerSession>;

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const vierge = (): Suivi => ({ transmis: [], signalements: [], sansReponse: [], usage: { questions: 0, parModele: 0, jetons: 0 } });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The single place where state changes. The brain and the panel only read it and call its actions;
 * every rule lives in the engine. State stays in the visitor's browser: two visitors never collide.
 */
export function creerSession(donnees: DonneesCerveau, ia?: IA) {
	// Raw state, replaced on every change: the 3D brain reads these lists and deep proxies would slow it down.
	let faits = $state.raw(copie(donnees.faits));
	let recus = $state.raw(copie(donnees.recus));
	let noeuds = $state.raw(copie(donnees.noeuds));
	let liens = $state.raw(copie(donnees.liens));
	let approuve = $state.raw<Approbations>({ pages: [], personnes: [] });
	let redigees = $state.raw<Record<string, string>>({});
	let suivi = $state.raw(vierge());
	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let attente = $state(false);
	let panne = $state<string | null>(null);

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

	/** A choice made during this visit can be undone until one of its repairs is approved: after that, people may have been told. */
	const annulable = (fait: Fait) => {
		const { pages, personnes } = reparation(fait, recus);
		return (
			fait.verite !== null &&
			donnees.faits.find((f) => f.id === fait.id)?.verite === null &&
			!pages.some((e) => approuve.pages.includes(clePage(fait.id, e.section))) &&
			!personnes.some((r) => approuve.personnes.includes(r.id))
		);
	};

	/** What a page stating another value should say instead, and whether that text passed the check. */
	const correction = (fait: Fait, enonce: Fait['enonces'][number], verite: string) => {
		const cle = clePage(fait.id, enonce.section);
		const texte = redigees[cle] ?? corrigerPassage(section(enonce.section), enonce, verite);
		return {
			cle,
			enonce,
			section: section(enonce.section),
			texte,
			parIA: cle in redigees,
			valide: correctionValide(texte, enonce, verite),
			approuvee: approuve.pages.includes(cle)
		};
	};

	/** Back to a state kept earlier. What was on screen belonged to the state being left: it goes. */
	const reprendre = (garde: Instantane) => {
		({ faits, recus, noeuds, liens, approuve, redigees, suivi } = garde);
		selection = null;
		chemin = [];
		onde = null;
		echange = null;
		panne = null;
	};

	/** A human acted on this fact: what was waiting for one (a flag, a note to its owners) is settled. */
	const classer = (faitId: string) => {
		suivi = {
			...suivi,
			transmis: suivi.transmis.filter((id) => id !== faitId),
			signalements: suivi.signalements.filter((s) => s.fait !== faitId)
		};
	};

	const faitChoisi = $derived(
		faits.find((f) => f.id === selection) ?? faits.find((f) => f.enonces.some((e) => e.section === selection)) ?? null
	);
	const aReparer = $derived(faitChoisi ? reparation(faitChoisi, recus) : { pages: [], personnes: [] });

	return {
		donnees,
		/** Name of the connected model, or null when the session runs without AI. */
		modele: ia?.nom ?? null,
		section,
		get faits() {
			return faits;
		},
		get recus() {
			return recus;
		},
		get noeuds() {
			return noeuds;
		},
		get liens() {
			return liens;
		},
		get approuve() {
			return approuve;
		},
		get selection() {
			return selection;
		},
		get chemin() {
			return chemin;
		},
		get onde() {
			return onde;
		},
		get echange() {
			return echange;
		},
		get attente() {
			return attente;
		},
		get panne() {
			return panne;
		},
		get faitChoisi() {
			return faitChoisi;
		},
		get noeudChoisi() {
			return noeuds.find((n) => n.id === selection) ?? null;
		},
		get compteurs() {
			return etat(faits, recus, approuve);
		},
		get etats() {
			return etatsNoeuds({ noeuds }, faits, recus, approuve);
		},
		get aReparer() {
			return aReparer;
		},
		get choixAnnulable() {
			return faitChoisi !== null && annulable(faitChoisi);
		},
		get instantane(): Instantane {
			return { faits, recus, noeuds, liens, approuve, redigees, suivi };
		},
		get suivi() {
			return suivi;
		},
		/** The team that owns a page, or null: read from the brain's links, which the visitor can change. */
		equipe: (sectionId: string) => equipe(sectionId, { noeuds, liens }),
		/** The teams that can decide on a fact: those owning a page that states it. */
		responsables: (fait: Fait) => responsables(fait, { noeuds, liens }),
		signale: (faitId: string) => suivi.signalements.some((s) => s.fait === faitId),
		/** The simulated notes to the teams that must decide or check, one per fact handed over. */
		get transmissions() {
			return suivi.transmis.map((id) => {
				const fait = leFait(id);
				const signalee = suivi.signalements.find((s) => s.fait === id)?.valeur ?? null;
				return {
					fait,
					equipes: responsables(fait, { noeuds, liens }),
					texte: messageResponsable(fait, signalee, fait.enonces.map((e) => section(e.section)))
				};
			});
		},
		/** For each page still stating another value: what it should say, and whether that text passed the check. */
		get corrections() {
			const fait = faitChoisi;
			if (!fait || fait.verite === null) return [];
			const verite = fait.verite;
			return aReparer.pages.map((enonce) => correction(fait, enonce, verite));
		},
		/** Every approved page fix, across all facts: what the owners of the pages must carry over. Brain Scan never edits a document. */
		get reports() {
			return faits.flatMap((fait) => {
				const verite = fait.verite;
				if (verite === null) return [];
				return reparation(fait, recus)
					.pages.map((enonce) => ({ fait, ...correction(fait, enonce, verite) }))
					.filter((c) => c.approuvee);
			});
		},
		/** The simulated outbox: one note per person an approved repair reaches. */
		get envois() {
			return recus
				.filter((r) => approuve.personnes.includes(r.id))
				.map((recu) => {
					const fait = leFait(recu.fait);
					const reponse = repondre(fait, donnees.sections);
					if ('refus' in reponse) throw new Error(`Envoi sur un fait non tranché : ${fait.id}`);
					return { recu, texte: messageRappel(recu, fait, reponse.source) };
				});
		},

		selectionner(id: string | null) {
			selection = id;
		},
		scanner() {
			onde = 'scan';
		},
		trancher(faitId: string, valeur: string, par = 'visiteur') {
			const decide = trancher(leFait(faitId), valeur, par, recus).fait;
			faits = faits.map((f) => (f.id === faitId ? decide : f));
			selection = faitId;
			onde = 'reparation';
			classer(faitId);
			// An earlier refusal on this fact is no longer true.
			if (echange?.fait?.id === faitId) echange = null;
		},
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
			suivi = {
				...suivi,
				signalements: [...suivi.signalements, { fait: fait.id, question, valeur: reponse.valeur, date: aujourdhui() }]
			};
		},
		/** A human checked a flagged answer and the value holds: the flag goes, and the check is kept as a decision. */
		confirmer(faitId: string, par = 'visiteur') {
			const fait = leFait(faitId);
			const reponse = repondre(fait, donnees.sections);
			if ('refus' in reponse) throw new Error(`Fait ${faitId} : en conflit, il faut d'abord choisir une valeur`);
			if (fait.verite === null) {
				const confirme = trancher(fait, reponse.valeur, par, recus).fait;
				faits = faits.map((f) => (f.id === faitId ? confirme : f));
			}
			classer(faitId);
		},
		/** A question with no answer has been dealt with (a page was written, or it was not a real question). */
		oublierQuestion(question: string) {
			suivi = { ...suivi, sansReponse: suivi.sansReponse.filter((q) => q.question !== question) };
		},
		/** Back to what the documents say: the fact is in conflict again, and the assistant refuses again. */
		annulerChoix(faitId: string) {
			if (!annulable(leFait(faitId))) throw new Error(`Fait ${faitId} : ce choix ne peut plus être annulé`);
			faits = faits.map((f) => (f.id === faitId ? { ...f, verite: null, tranche_par: null } : f));
			// A rewording was written for the value just taken back: it must not come out again under another one.
			const prefixe = clePage(faitId, '');
			redigees = Object.fromEntries(Object.entries(redigees).filter(([cle]) => !cle.startsWith(prefixe)));
			if (echange?.fait?.id === faitId) echange = null;
		},
		approuverPage(faitId: string, sectionId: string) {
			approuve = { ...approuve, pages: [...approuve.pages, clePage(faitId, sectionId)] };
		},
		prevenir(recuId: string) {
			approuve = { ...approuve, personnes: [...approuve.personnes, recuId] };
		},
		toutApprouver(faitId: string) {
			const { pages, personnes } = reparation(leFait(faitId), recus);
			approuve = {
				pages: [...new Set([...approuve.pages, ...pages.map((e) => clePage(faitId, e.section))])],
				personnes: [...new Set([...approuve.personnes, ...personnes.map((r) => r.id)])]
			};
		},
		/** Ask a model to reword a page. Its text replaces the mechanical fix only if the server's check accepted it. */
		async reformuler(faitId: string, sectionId: string) {
			const verite = leFait(faitId).verite;
			if (!ia || verite === null) throw new Error('Reformulation impossible : pas de modèle, ou fait non tranché');
			attente = true;
			panne = null;
			try {
				redigees = { ...redigees, [clePage(faitId, sectionId)]: await ia.rediger(faitId, sectionId, verite) };
			} catch (e) {
				panne = message(e);
			} finally {
				attente = false;
			}
		},
		/**
		 * Ask the assistant. The search finds the fact; a model is asked only when the search finds nothing.
		 * Either way the value comes from the engine. A given value leaves a receipt; a refusal or a miss leaves none.
		 */
		async demander(question: string, destinataire = 'visiteur', via = 'assistant intégré') {
			const trouve = rechercher(question, { noeuds, faits });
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
					enPanne = message(e);
				} finally {
					attente = false;
				}
			}

			const fait = faits.find((f) => f.id === id) ?? null;
			const reponse = fait ? repondre(fait, donnees.sections) : null;
			let recu: string | null = null;
			if (fait && reponse && 'valeur' in reponse) {
				recu = `R-${String(recus.length + 1).padStart(3, '0')}`;
				recus = [
					...recus,
					{
						id: recu,
						question,
						fait: fait.id,
						valeur_donnee: reponse.valeur,
						section: reponse.source.id,
						destinataire,
						date: aujourdhui(),
						via
					}
				];
			}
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

		renommer(id: string, libelle: string) {
			if (!libelle.trim()) throw new Error('Un nœud doit garder un libellé');
			noeuds = noeuds.map((n) => (n.id === id ? { ...n, libelle: libelle.trim() } : n));
		},
		/** A link drawn by hand between two nodes. Already linked, or the same node twice: nothing happens. */
		lier(source: string, cible: string) {
			const deja = liens.some((l) => (l.source === source && l.cible === cible) || (l.source === cible && l.cible === source));
			if (source === cible || deja) return;
			liens = [...liens, { source, cible, type: 'depend', valide: true }];
		},
		validerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.map((l) => (l === lien ? { ...l, valide: true } : l));
		},
		supprimerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.filter((l) => l !== lien);
		},

		reprendre,
		remettreAZero() {
			reprendre({
				faits: copie(donnees.faits),
				recus: copie(donnees.recus),
				noeuds: copie(donnees.noeuds),
				liens: copie(donnees.liens),
				approuve: { pages: [], personnes: [] },
				redigees: {},
				suivi: vierge()
			});
		}
	};
}
