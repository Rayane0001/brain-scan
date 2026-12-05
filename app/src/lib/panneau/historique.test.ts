import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { annulable, appliquer, inverse, type Entree, type Graphe } from './historique.ts';

const base = { par: 'test', date: '2026-12-05', note: '' };
const depart: Graphe = { faits: donnees.faits, noeuds: donnees.noeuds, liens: donnees.liens, approuve: { pages: [], personnes: [] }, redigees: {} };
const lien = { source: 'E-rh', cible: 'P-remboursement', type: 'depend' as const, valide: false };
const entrees: Entree[] = [
	{ ...base, id: 'D-1', type: 'choix', fait: 'F-teletravail', sujet: '', valeur: '3', unite: 'jours', ecartees: ['2'] },
	{ ...base, id: 'D-6', type: 'approbation', fait: 'F-teletravail', sujet: '', pages: ['F-teletravail:x'], personnes: [] },
	{ ...base, id: 'D-7', type: 'reouverture', fait: 'F-teletravail', sujet: '', valeur: '3', unite: 'jours', ecartees: ['2'], retirees: { pages: ['F-teletravail:x'], personnes: [], redigees: {} } },
	{ ...base, id: 'D-2', type: 'liaison', lien },
	{ ...base, id: 'D-3', type: 'validation', lien },
	{ ...base, id: 'D-4', type: 'renommage', cible: 'E-rh', avant: 'Équipe RH', apres: 'Ressources humaines' },
	{
		...base,
		id: 'D-5',
		type: 'suppression',
		noeud: donnees.noeuds.find((n) => n.id === 'P-incident')!,
		liens: donnees.liens.filter((l) => l.source === 'P-incident' || l.cible === 'P-incident')
	}
];
// A node or link brought back comes back at the end of its list: compare contents, not order.
const cle = (x: { id?: string; source?: string; cible?: string }) => x.id ?? `${x.source}>${x.cible}`;
const trie = (g: Graphe) => ({ ...g, noeuds: g.noeuds.toSorted((a, b) => cle(a).localeCompare(cle(b))), liens: g.liens.toSorted((a, b) => cle(a).localeCompare(cle(b))) });

describe('the journal', () => {
	it('every entry, a return included, has an inverse that brings the graph back', () => {
		let g = depart;
		for (const e of entrees) {
			const avant = g;
			g = appliquer(g, e, donnees.recus);
			expect(trie(appliquer(g, inverse(e), donnees.recus))).toEqual(trie(avant));
		}
		const retour: Entree = { ...base, id: 'D-6', type: 'retour', vers: 'D-1', annulees: entrees };
		expect(trie(appliquer(g, retour, donnees.recus))).toEqual(trie(depart));
		expect(trie(appliquer(appliquer(g, retour, donnees.recus), inverse(retour), donnees.recus))).toEqual(trie(g));
		expect(inverse(inverse(retour))).toEqual(retour);
	});

	it('a change and its own undo cancel out: the entry before them can be undone again', () => {
		const [choix] = entrees;
		const relier = (source: string): Entree => ({ ...base, id: 'D-2', type: 'liaison', lien: { ...lien, source } });
		const lie = relier('F-teletravail');
		// A link to a fact does not touch its value.
		expect(annulable([choix, lie], choix)).toBe(true);
		const ajoute: Entree = { ...base, id: 'D-1', type: 'ajout', noeud: donnees.noeuds[0], liens: [] };
		const relie = relier(donnees.noeuds[0].id);
		expect(annulable([ajoute, relie], ajoute)).toBe(false);
		expect(annulable([ajoute, relie, { ...inverse(relie), id: 'D-3', annule: 'D-2' }], ajoute)).toBe(true);
	});
});
