import { suggerer, type Suggestion } from '@brainscan/moteur/recherche.ts';
import { DES_DOCUMENTS, type DonneesCerveau, type Lien, type Noeud, type TypeNoeud } from '@brainscan/moteur/types.ts';
import type { Modification } from './session.svelte.ts';

export const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** What graph editing reads from the session that composes it. */
export type ContexteEdition = {
	donnees: DonneesCerveau;
	selection(): string | null;
	selectionner(id: string | null): void;
	noter(m: Pick<Modification, 'type' | 'noeud' | 'liens' | 'par' | 'note'>): void;
};

/** The graph-editing slice of the session: nodes and links by hand. Additions and removals go to the session's journal. */
export function creerEdition(ctx: ContexteEdition) {
	// Raw state, replaced on every change: the 3D brain reads these lists and deep proxies would slow it down.
	let noeuds = $state.raw(copie(ctx.donnees.noeuds));
	let liens = $state.raw(copie(ctx.donnees.liens));

	const leLien = (source: string, cible: string) => {
		const l = liens.find((x) => x.source === source && x.cible === cible);
		if (!l) throw new Error(`Lien inconnu : ${source} → ${cible}`);
		// A page stating a fact comes from the documents: it changes by re-importing them, not by hand.
		if (l.type === 'enonce') throw new Error('Un lien tiré des documents ne se modifie pas à la main');
		return l;
	};

	const actions = {
		get noeuds() {
			return noeuds;
		},
		get liens() {
			return liens;
		},
		renommer(id: string, libelle: string) {
			if (!libelle.trim()) throw new Error('Un nœud doit garder un libellé');
			noeuds = noeuds.map((n) => (n.id === id ? { ...n, libelle: libelle.trim() } : n));
		},
		/** A link drawn by hand between two nodes. Already linked, or the same node twice: nothing happens. */
		lier(source: string, cible: string, raison?: string) {
			const deja = liens.some((l) => (l.source === source && l.cible === cible) || (l.source === cible && l.cible === source));
			if (source === cible || deja) return;
			liens = [...liens, { source, cible, type: 'depend', valide: true, raison }];
		},
		validerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.map((l) => (l === lien ? { ...l, valide: true } : l));
		},
		/**
		 * Add a node by hand. Its links to what exists are proposed from shared words, each with its reason,
		 * and wait for a human to validate them. It is placed next to its closest neighbour.
		 */
		ajouter(type: TypeNoeud, libelle: string, par = 'visiteur', note = '', choisis?: Suggestion[]) {
			const nom = libelle.trim();
			if (!nom) throw new Error('Un nœud a besoin d’un libellé');
			if (DES_DOCUMENTS.includes(type)) throw new Error('Une page ou un fait vient des documents : importez-les');
			const id = `N-${crypto.randomUUID().slice(0, 8)}`;
			// Links a human already approved (an applied proposal) arrive valid; guessed ones wait.
			const idees = choisis ?? suggerer(nom, { noeuds, liens, sections: ctx.donnees.sections });
			const proche = noeuds.find((n) => n.id === idees[0]?.noeud);
			const pres = (v = 0) => v + (Math.random() - 0.5) * 30;
			const noeud: Noeud = { id, type, libelle: nom, domaine: proche?.domaine ?? 'autre', x: pres(proche?.x), y: pres(proche?.y), z: pres(proche?.z) };
			const nouveaux: Lien[] = idees.map((i) => ({ source: id, cible: i.noeud, type: 'depend', valide: !!choisis, raison: i.raison }));
			noeuds = [...noeuds, noeud];
			liens = [...liens, ...nouveaux];
			ctx.noter({ type: 'ajout', noeud, liens: nouveaux, par, note });
			ctx.selectionner(id);
			return id;
		},
		/** Remove a hand-made node and its links. Pages and facts follow the documents: they cannot be removed here. */
		supprimer(id: string, par = 'visiteur', note = '') {
			const noeud = noeuds.find((n) => n.id === id);
			if (!noeud) throw new Error(`Nœud inconnu : ${id}`);
			if (DES_DOCUMENTS.includes(noeud.type)) throw new Error('Une page ou un fait vient des documents : il change en les réimportant');
			const partis = liens.filter((l) => l.source === id || l.cible === id);
			noeuds = noeuds.filter((n) => n !== noeud);
			liens = liens.filter((l) => !partis.includes(l));
			if (ctx.selection() === id) ctx.selectionner(null);
			ctx.noter({ type: 'suppression', noeud, liens: partis, par, note });
		},
		supprimerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.filter((l) => l !== lien);
		}
	};

	return {
		actions,
		/** Undo a removal: the node comes back with those of its links whose other end still exists. */
		retablir(e: Modification, par: string, note: string) {
			const ids = new Set([...noeuds.map((n) => n.id), e.noeud.id]);
			const revenus = e.liens.filter((l) => ids.has(l.source) && ids.has(l.cible));
			noeuds = [...noeuds, e.noeud];
			liens = [...liens, ...revenus];
			ctx.noter({ type: 'ajout', noeud: e.noeud, liens: revenus, par, note });
			ctx.selectionner(e.noeud.id);
		},
		restaurer(n: Noeud[], l: Lien[]) {
			noeuds = n;
			liens = l;
		}
	};
}
