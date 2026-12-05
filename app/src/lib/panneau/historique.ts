import { trancher } from '@brainscan/moteur/moteur.ts';
import type { Fait, Lien, Noeud, Recu } from '@brainscan/moteur/types.ts';

// The journal is the only way the graph changes: every entry applies through `appliquer` and has an exact inverse.
// So one entry can be undone, and the brain can go back to the moment before any entry; going back is an entry too.

/** `annule`: the entry this one undoes. */
type Base = { id: string; par: string; date: string; note: string; annule?: string };
/** A value chosen for a fact, or a choice reopened. */
export type Decision = Base & { type: 'choix' | 'reouverture'; fait: string; sujet: string; valeur: string; unite: string; ecartees: string[]; incidentRetire?: string };
export type Approbation = Base & {
	type: 'approbation' | 'desapprobation'; fait: string; sujet: string; pages: string[]; personnes: string[];
	incident: string; corrections: string[];
};
/** A node added or removed, with the links that came or went with it. */
export type Modification = Base & { type: 'ajout' | 'suppression'; noeud: Noeud; liens: Lien[] };
/** A link drawn, removed, validated or sent back to review. */
export type Liaison = Base & { type: 'liaison' | 'deliaison' | 'validation' | 'devalidation'; lien: Lien };
export type Renommage = Base & { type: 'renommage'; cible: string; avant: string; apres: string };
/** A human vouches for a value the AI chose alone (`decision`), or takes that back. The value itself does not change. */
export type Confirmation = Base & { type: 'confirmation' | 'infirmation'; fait: string; sujet: string; valeur: string; unite: string; decision: string };
/** Back to the moment before entry `vers`: every entry from it on, undone in reverse order. */
export type Retour = Base & { type: 'retour'; vers: string; annulees: Entree[]; incidentsRetires?: { fait: string; id: string }[] };
export type Entree = Decision | Approbation | Confirmation | Modification | Liaison | Renommage | Retour;

/** What the journal changes. Repairs are not in it: the Rappel registry follows the values the journal sets. */
export type Graphe = { faits: Fait[]; noeuds: Noeud[]; liens: Lien[] };

const contraire = { choix: 'reouverture', reouverture: 'choix', approbation: 'desapprobation', desapprobation: 'approbation', confirmation: 'infirmation', infirmation: 'confirmation', ajout: 'suppression', suppression: 'ajout', liaison: 'deliaison', deliaison: 'liaison', validation: 'devalidation', devalidation: 'validation' } as const;
const meme = (a: Lien, b: Lien) => a.source === b.source && a.cible === b.cible;

export function inverse(e: Entree): Entree {
	if ('annulees' in e) return { ...e, annulees: e.annulees.map(inverse).toReversed() };
	if ('avant' in e) return { ...e, avant: e.apres, apres: e.avant };
	return { ...e, type: contraire[e.type] } as Entree;
}

/** The plain entries an entry amounts to, in the order they apply: a return is the inverses of what it undoes. */
export function effets(e: Entree): Entree[] {
	return 'annulees' in e ? e.annulees.toReversed().flatMap((a) => effets(inverse(a))) : [e];
}

/** What an entry is about. A later entry on the same subject means this one no longer matches the state. */
export function sujets(e: Entree): string[] {
	if ('annulees' in e) return e.annulees.flatMap(sujets);
	if ('lien' in e) return [`${e.lien.source}>${e.lien.cible}`, e.lien.source, e.lien.cible];
	if ('noeud' in e) return [e.noeud.id];
	if ('avant' in e) return [e.cible];
	if ('corrections' in e) return e.corrections.map((id) => `approbation:${id}`);
	return [`valeur:${e.fait}`];
}

/**
 * One entry undoes alone only while nothing later touched its subject; a return, only while it is the last entry.
 * A later change and its own undo cancel out: they leave the subject as it was.
 */
export function annulable(journal: Entree[], e: Entree) {
	const i = journal.indexOf(e);
	if (i < 0) return false;
	const apres = journal.slice(i + 1);
	const neutres = new Set(apres.flatMap((x) => (x.annule && apres.some((y) => y.id === x.annule) ? [x.id, x.annule] : [])));
	const restent = apres.filter((x) => !neutres.has(x.id));
	if ('annulees' in e) return !restent.length;
	const siens = sujets(e);
	return !restent.some((x) => sujets(x).some((s) => siens.includes(s)));
}

/** The graph after one entry. Pure: the session keeps the result. */
export function appliquer(g: Graphe, e: Entree, recus: Recu[]): Graphe {
	switch (e.type) {
		case 'choix': {
			const fait = g.faits.find((f) => f.id === e.fait);
			if (!fait) throw new Error(`Fait inconnu : ${e.fait}`);
			const decide = trancher(fait, e.valeur, e.par, recus).fait;
			return { ...g, faits: g.faits.map((f) => (f === fait ? decide : f)) };
		}
		case 'reouverture':
			return { ...g, faits: g.faits.map((f) => (f.id === e.fait ? { ...f, verite: null, tranche_par: null } : f)) };
		case 'approbation':
		case 'desapprobation':
		case 'confirmation':
		case 'infirmation':
			return g;
		case 'ajout': {
			const ids = new Set([...g.noeuds.map((n) => n.id), e.noeud.id]);
			return { ...g, noeuds: [...g.noeuds, e.noeud], liens: [...g.liens, ...e.liens.filter((l) => ids.has(l.source) && ids.has(l.cible))] };
		}
		case 'suppression':
			return {
				...g,
				noeuds: g.noeuds.filter((n) => n.id !== e.noeud.id),
				liens: g.liens.filter((l) => l.source !== e.noeud.id && l.cible !== e.noeud.id)
			};
		case 'liaison':
			return { ...g, liens: [...g.liens, e.lien] };
		case 'deliaison':
			return { ...g, liens: g.liens.filter((l) => !meme(l, e.lien)) };
		case 'validation':
		case 'devalidation':
			return { ...g, liens: g.liens.map((l) => (meme(l, e.lien) ? { ...l, valide: e.type === 'validation' } : l)) };
		case 'renommage':
			return { ...g, noeuds: g.noeuds.map((n) => (n.id === e.cible ? { ...n, libelle: e.apres } : n)) };
		case 'retour':
			return e.annulees.toReversed().reduce((etat, a) => appliquer(etat, inverse(a), recus), g);
	}
}
