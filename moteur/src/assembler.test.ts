import { describe, expect, it } from 'vitest';
import { assembler, type Extraction } from './assembler';
import { cerveau, corpus } from './donnees';
import { conflits, verifier } from './moteur';
import { rechercher } from './recherche';

const section = { id: 'S-a', page: 'Policy', titre: 'Meals', url: 'https://h.example/a.md#L1-L2', commit: 'c1', texte: 'Meals are capped at $80 per person.' };
const extraction = (citation: string): Extraction => ({
	vues: [],
	faits: [{ id: 'F-a', sujet: 'Meal cap', unite: 'USD', domaine: 'frais', enonces: [{ section: 'S-a', valeur: '80', citation }] }],
	noeuds: [{ id: 'E-a', type: 'equipe', libelle: 'Finance', domaine: 'frais' }],
	liens: [{ source: 'S-a', cible: 'E-a', type: 'appartient' }]
});

describe('assembler', () => {
	it('builds nodes and links for the facts and only the sections they quote', () => {
		const brain = assembler([section, { ...section, id: 'S-b' }], extraction('capped at $80 per person'));
		expect(brain.sections.map((s) => s.id)).toEqual(['S-a']);
		expect(brain.noeuds.map((n) => n.id)).toEqual(['F-a', 'S-a', 'E-a']);
		expect(brain.liens).toContainEqual({ source: 'F-a', cible: 'S-a', type: 'enonce', valide: true });
	});
	it('refuses a quote that is not in its section', () => {
		expect(() => assembler([section], extraction('capped at $80 per meal'))).toThrow(/F-a/);
	});
});

describe('the real GitLab brain', () => {
	const gitlab = cerveau('gitlab')!;
	it('quotes every statement word for word from the handbook', () => {
		const sections = new Map(gitlab.sections.map((s) => [s.id, s]));
		expect(gitlab.faits.flatMap((f) => f.enonces.filter((e) => !verifier(e, sections.get(e.section)!)))).toEqual([]);
	});
	it('finds the one real contradiction: the team meal cap, $100 on the card page and $80 in the expense policy', () => {
		expect(conflits(gitlab.faits).map((f) => f.id)).toEqual(['F-gl-repas-equipe']);
		expect(rechercher("Quel est le plafond d'un repas d'équipe ?", gitlab).faits[0]).toBe('F-gl-repas-equipe');
		expect(rechercher('team meal limit per person', gitlab).faits[0]).toBe('F-gl-repas-equipe');
	});
	it('opens only the brains it knows, by their own name', () => {
		expect(cerveau('toString')).toBeUndefined();
		expect(cerveau(42)).toBeUndefined();
	});
});

describe("the hackathon's own documents", () => {
	const vca = cerveau('vca')!;
	it('quotes every statement word for word from the official pages', () => {
		const sections = new Map(vca.sections.map((s) => [s.id, s]));
		expect(vca.faits.flatMap((f) => f.enonces.filter((e) => !verifier(e, sections.get(e.section)!)))).toEqual([]);
	});
	it('finds the three real contradictions, and the demo starts on where to submit the project', () => {
		expect(conflits(vca.faits).map((f) => f.id)).toEqual(['F-vca-depot', 'F-vca-duel', 'F-vca-repechage']);
		expect(vca.faits[0].enonces[0].valeur).toBe("page d'équipe");
		expect(rechercher('Où déposer le projet avant la clôture ?', vca).faits[0]).toBe('F-vca-depot');
	});
	it('a real corpus ships no AI answer: nobody logged one, so none is invented', () => {
		expect(Object.entries(corpus).filter(([, c]) => !c.fictif && c.recus.length).map(([nom]) => nom)).toEqual([]);
	});
	it('dates the rules by their own reference, so the slides do not look newer than the text that binds', () => {
		// « Référence du texte : vca2-reglement-2026-12-05 » on the rules page; the FAQ and the prizes page give no date.
		expect([...new Set(vca.sections.map((s) => `${s.page} ${s.date}`))].sort()).toEqual([
			"Brief d'ouverture 2026-12-05", 'FAQ undefined', 'Jury et dotations undefined', 'Règlement 2026-12-05'
		]);
	});
});
