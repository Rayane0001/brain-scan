import { describe, expect, it } from 'vitest';
import { chercher, inspecter, refus, tendances, voisins } from './agent';
import { donnees } from './donnees';

describe('what the agent reads', () => {
	it('search finds facts and nodes from free words', () => {
		const r = chercher(donnees, 'plafond repas note de frais');
		expect(r.faits[0]).toBe('F-plafond-repas');
		expect(r.noeuds.map((n) => n.noeud)).toContain('O-notes-frais');
	});

	it('inspects a fact with its conflict and the page of each statement', () => {
		const { fait } = inspecter(donnees, 'F-plafond-repas');
		expect(fait?.en_conflit).toBe(true);
		expect(fait?.enonces.every((e) => e.page)).toBe(true);
		expect(() => inspecter(donnees, 'F-inventé')).toThrow(/inconnu/);
	});

	it('lists neighbours, and the trends of the whole brain', () => {
		expect(voisins(donnees, 'F-plafond-repas').length).toBeGreaterThan(1);
		const t = tendances(donnees);
		expect(Object.values(t.conflits_par_domaine).flat()).toHaveLength(5);
		expect(t.plus_relies[0].liens).toBeGreaterThanOrEqual(t.plus_relies.at(-1)!.liens);
	});
});

describe('what the agent may propose', () => {
	const raison = 'parce que';
	it('accepts sound proposals', () => {
		expect(refus(donnees, { type: 'ajout', genre: 'role', libelle: 'Contrôleur de gestion', liens: ['E-finance'], raison })).toBeNull();
		expect(refus(donnees, { type: 'lien', source: 'E-rh', cible: 'O-notes-frais', raison })).toBeNull();
		expect(refus(donnees, { type: 'suppression', noeud: 'P-incident', raison })).toBeNull();
		expect(refus(donnees, { type: 'choix', fait: 'F-plafond-repas', valeur: '28', raison })).toBeNull();
		// Either way round: the neighbours tool does not say which way a link was drawn.
		expect(refus(donnees, { type: 'retrait', source: 'F-plafond-repas', cible: 'P-remboursement', raison })).toBeNull();
	});

	it('refuses what would break the brain or invent a value', () => {
		expect(refus(donnees, { type: 'ajout', genre: 'equipe', libelle: 'équipe finance', liens: [], raison })).toMatch(/existe déjà/);
		expect(refus(donnees, { type: 'ajout', genre: 'role', libelle: 'X', liens: ['N-fantome'], raison })).toMatch(/inconnu/);
		expect(refus(donnees, { type: 'lien', source: 'E-rh', cible: 'E-rh', raison })).toMatch(/lui-même/);
		expect(refus(donnees, { type: 'suppression', noeud: 'F-plafond-repas', raison })).toMatch(/documents/);
		expect(refus(donnees, { type: 'choix', fait: 'F-plafond-repas', valeur: '25', raison })).toMatch(/Aucune page/);
		expect(refus(donnees, { type: 'choix', fait: 'F-plafond-repas', valeur: '28', raison: ' ' })).toMatch(/raison/);
		expect(refus(donnees, { type: 'retrait', source: 'F-plafond-repas', cible: 'S-frais-politique', raison })).toMatch(/documents/);
		expect(refus(donnees, { type: 'retrait', source: 'E-rh', cible: 'E-finance', raison })).toMatch(/pas reliés/);
	});
});
