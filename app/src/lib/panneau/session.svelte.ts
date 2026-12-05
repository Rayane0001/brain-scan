import { clePage, etat, etatsNoeuds, reparation, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { Approbations, DonneesCerveau, Fait, Reponse } from '@brainscan/moteur/types.ts';
import { correctionValide, corrigerPassage, messageRappel } from '#lib/assistant/reparation.ts';

/** One question asked to the assistant. `fait: null` = nothing in the brain matches. */
export type Echange = {
	question: string;
	fait: Fait | null;
	reponse: Reponse | null;
	par: 'recherche' | 'ia';
	recu: string | null;
	panne: string | null;
};
/** What the session asks a model. Left out, everything still works, without free-form routing or rewording. */
export type IA = {
	nom: string;
	router(question: string): Promise<string | null>;
	rediger(fait: string, section: string, verite: string): Promise<string>;
};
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
export type Session = ReturnType<typeof creerSession>;

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));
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
	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let attente = $state(false);
	let panne = $state<string | null>(null);
	let journal = $state.raw<Decision[]>([]);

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

	const noter = (type: Decision['type'], fait: Fait, valeur: string, par: string, note: string) => {
		const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
		journal = [
			...journal,
			{ id: `D-${journal.length + 1}`, type, fait: fait.id, sujet: fait.sujet, valeur, unite: fait.unite, ecartees: valeurs.filter((v) => v !== valeur), par, date: new Date().toISOString(), note: note.trim() }
		];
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
		/** Every decision and reopening of this session, oldest first. */
		get journal() {
			return journal;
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
		/** For each page still stating another value: what it should say, and whether that text passed the check. */
		get corrections() {
			const fait = faitChoisi;
			if (!fait || fait.verite === null) return [];
			const verite = fait.verite;
			return aReparer.pages.map((enonce) => {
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
		trancher(faitId: string, valeur: string, par = 'visiteur', note = '') {
			const decide = trancher(leFait(faitId), valeur, par, recus).fait;
			noter('choix', decide, valeur, par, note);
			faits = faits.map((f) => (f.id === faitId ? decide : f));
			selection = faitId;
			onde = 'reparation';
			// An earlier refusal on this fact is no longer true.
			if (echange?.fait?.id === faitId) echange = null;
		},
		/** Undo a choice: the fact is in conflict again, and the repairs approved for it are dropped with it. */
		rouvrir(faitId: string, par = 'visiteur', note = '') {
			const fait = leFait(faitId);
			if (fait.verite === null) throw new Error(`Fait ${faitId} : aucune valeur choisie à rouvrir`);
			const duFait = (cle: string) => cle.startsWith(`${faitId}:`);
			noter('reouverture', fait, fait.verite, par, note);
			faits = faits.map((f) => (f.id === faitId ? { ...f, verite: null, tranche_par: null } : f));
			approuve = {
				pages: approuve.pages.filter((k) => !duFait(k)),
				personnes: approuve.personnes.filter((id) => recus.find((r) => r.id === id)?.fait !== faitId)
			};
			redigees = Object.fromEntries(Object.entries(redigees).filter(([k]) => !duFait(k)));
			selection = faitId;
			onde = null;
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
			if (!id && ia) {
				attente = true;
				try {
					id = await ia.router(question);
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
						date: new Date().toISOString().slice(0, 10),
						via
					}
				];
			}
			chemin = fait ? [...fait.enonces.map((e) => e.section), fait.id] : [];
			if (fait) selection = fait.id;
			echange = { question, fait, reponse, par, recu, panne: enPanne };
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

		remettreAZero() {
			faits = copie(donnees.faits);
			recus = copie(donnees.recus);
			noeuds = copie(donnees.noeuds);
			liens = copie(donnees.liens);
			approuve = { pages: [], personnes: [] };
			redigees = {};
			selection = null;
			chemin = [];
			onde = null;
			echange = null;
			panne = null;
			journal = [];
		}
	};
}
