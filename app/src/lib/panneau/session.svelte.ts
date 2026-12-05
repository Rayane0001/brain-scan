import { clePage, etat, etatsNoeuds, reparation, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { Approbations, DonneesCerveau, Fait, Reponse } from '@brainscan/moteur/types.ts';

/** One question asked to the assistant. `fait: null` = nothing in the brain matches. */
export type Echange = { question: string; fait: Fait | null; reponse: Reponse | null };
export type Onde = 'scan' | 'reparation' | null;
export type Session = ReturnType<typeof creerSession>;

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * The single place where state changes. The brain and the panel only read it and call its actions;
 * every rule lives in the engine. State stays in the visitor's browser: two visitors never collide.
 */
export function creerSession(donnees: DonneesCerveau) {
	let faits = $state(copie(donnees.faits));
	let recus = $state(copie(donnees.recus));
	let approuve = $state<Approbations>({ pages: [], personnes: [] });
	let selection = $state<string | null>(null);
	let chemin = $state<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state<Echange | null>(null);

	const faitChoisi = $derived(
		faits.find((f) => f.id === selection) ?? faits.find((f) => f.enonces.some((e) => e.section === selection)) ?? null
	);

	return {
		donnees,
		get faits() {
			return faits;
		},
		get recus() {
			return recus;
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
		get faitChoisi() {
			return faitChoisi;
		},
		get compteurs() {
			return etat(faits, recus, approuve);
		},
		get etats() {
			return etatsNoeuds(donnees, faits, recus, approuve);
		},
		get aReparer() {
			return faitChoisi ? reparation(faitChoisi, recus) : { pages: [], personnes: [] };
		},

		selectionner(id: string | null) {
			selection = id;
		},
		scanner() {
			onde = 'scan';
		},
		trancher(faitId: string, valeur: string, par = 'visiteur') {
			const fait = faits.find((f) => f.id === faitId);
			if (!fait) throw new Error(`Fait inconnu : ${faitId}`);
			const decide = trancher(fait, valeur, par, recus).fait;
			faits = faits.map((f) => (f.id === faitId ? decide : f));
			onde = 'reparation';
		},
		approuverPage(faitId: string, section: string) {
			approuve.pages.push(clePage(faitId, section));
		},
		prevenir(recuId: string) {
			approuve.personnes.push(recuId);
		},
		toutApprouver(faitId: string) {
			const fait = faits.find((f) => f.id === faitId);
			if (!fait) throw new Error(`Fait inconnu : ${faitId}`);
			const { pages, personnes } = reparation(fait, recus);
			approuve.pages.push(...pages.map((e) => clePage(faitId, e.section)));
			approuve.personnes.push(...personnes.map((r) => r.id));
		},
		/** Ask the assistant. A given value leaves a receipt; a refusal or a miss leaves none. */
		demander(question: string, destinataire = 'visiteur', via = 'assistant intégré') {
			const trouve = rechercher(question, { noeuds: donnees.noeuds, faits });
			chemin = trouve.chemin;
			const fait = faits.find((f) => f.id === trouve.faits[0]) ?? null;
			const reponse = fait ? repondre(fait, donnees.sections) : null;
			if (fait && reponse && 'valeur' in reponse) {
				recus.push({
					id: `R-${String(recus.length + 1).padStart(3, '0')}`,
					question,
					fait: fait.id,
					valeur_donnee: reponse.valeur,
					section: reponse.source.id,
					destinataire,
					date: new Date().toISOString().slice(0, 10),
					via
				});
			}
			if (fait) selection = fait.id;
			echange = { question, fait, reponse };
		},
		remettreAZero() {
			faits = copie(donnees.faits);
			recus = copie(donnees.recus);
			approuve = { pages: [], personnes: [] };
			selection = null;
			chemin = [];
			onde = null;
			echange = null;
		}
	};
}
