import { describe, expect, it } from 'vitest';
import { corpus, donnees } from './donnees';
import { clePage, conflits, enConflit, etat, etatsNoeuds, repondre, trancher, verifier } from './moteur';
import { rechercher, suggerer } from './recherche';
import type { Approbations, Fait } from './types';

const fait = (id: string) => donnees.faits.find((f) => f.id === id)!;
const rien: Approbations = { pages: [], personnes: [] };

describe('brain.json respects the contract', () => {
	it('every statement is quoted word for word from its section', () => {
		const faux = donnees.faits.flatMap((f) =>
			f.enonces.filter((e) => {
				const section = donnees.sections.find((s) => s.id === e.section);
				return !section || !verifier(e, section);
			})
		);
		expect(faux).toEqual([]);
	});

	it('every page date, when given, is a real day that has passed', () => {
		const sections = Object.values(corpus).flatMap((c) => c.sections);
		const fausses = sections.filter((s) => s.date !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(s.date) && new Date(s.date) <= new Date()));
		expect(sections.some((s) => s.date)).toBe(true);
		expect(fausses.map((s) => s.id)).toEqual([]);
	});

	it('every fact, section and link end has a node', () => {
		const ids = new Set(donnees.noeuds.map((n) => n.id));
		const attendus = [
			...donnees.faits.map((f) => f.id),
			...donnees.sections.map((s) => s.id),
			...donnees.liens.flatMap((l) => [l.source, l.cible])
		];
		expect(attendus.filter((id) => !ids.has(id))).toEqual([]);
	});
});

describe('verifier', () => {
	const section = donnees.sections[0];
	it('rejects a quote that is not in the section', () => {
		expect(verifier({ section: section.id, valeur: '35', citation: '35 € par repas' }, section)).toBe(false);
	});
	it('rejects a value that is not in the quote', () => {
		expect(verifier({ section: section.id, valeur: '35', citation: '28 € par repas' }, section)).toBe(false);
	});
});

describe('see, decide, repair', () => {
	it('finds the facts whose pages disagree', () => {
		expect(conflits(donnees.faits).map((f) => f.id)).toEqual(['F-plafond-repas', 'F-teletravail', 'F-plafond-hotel', 'F-periode-essai', 'F-longueur-mdp']);
		expect(etat(donnees.faits, donnees.recus, rien)).toEqual({ accordes: 7, enConflit: 5, desynchronises: 0 });
	});

	it('refuses to answer on a fact in conflict, answers with its source otherwise', () => {
		expect(repondre(fait('F-plafond-repas'), donnees.sections)).toMatchObject({ refus: 'conflit' });
		expect(repondre(fait('F-rotation-mdp'), donnees.sections)).toMatchObject({
			valeur: '90',
			source: { id: 'S-secu-mdp' }
		});
	});

	it('a refusal quotes the pages, not the rewordings written ahead for the repair', () => {
		const duel = corpus.vca.faits.find((f) => f.id === 'F-vca-duel')!;
		expect(duel.enonces.some((e) => e.reformulations)).toBe(true);
		const reponse = repondre(duel, corpus.vca.sections);
		expect('refus' in reponse && reponse.enonces.every((e) => !('reformulations' in e) && e.citation)).toBe(true);
	});

	it('lists the pages and the people to repair once a human decides', () => {
		const { fait: decide, pages, personnes } = trancher(fait('F-plafond-repas'), '28', 'resp-finance', donnees.recus);
		expect(pages.map((e) => e.section)).toEqual(['S-frais-faq', 'S-frais-guide']);
		expect(personnes.map((r) => r.id)).toEqual(['R-001', 'R-002', 'R-003']);
		expect(repondre(decide, donnees.sections)).toMatchObject({ valeur: '28', source: { id: 'S-frais-politique' } });
	});

	it('refuses a value no page states', () => {
		expect(() => trancher(fait('F-plafond-repas'), '35', 'resp-finance', donnees.recus)).toThrow();
	});

	it('stays out of sync until every page and person is approved', () => {
		const { fait: decide, pages, personnes } = trancher(fait('F-plafond-repas'), '28', 'resp-finance', donnees.recus);
		const faits = donnees.faits.map((f) => (f.id === decide.id ? decide : f));
		expect(etat(faits, donnees.recus, rien)).toEqual({ accordes: 7, enConflit: 4, desynchronises: 1 });
		expect(etatsNoeuds(donnees, faits, donnees.recus, rien)).toMatchObject({
			'F-plafond-repas': 'desynchronise',
			'S-frais-politique': 'accorde',
			'S-frais-faq': 'desynchronise',
			'S-rh-livret': 'conflit',
			'E-finance': 'neutre'
		});

		const tout: Approbations = {
			pages: pages.map((e) => clePage(decide.id, e.section)),
			personnes: personnes.map((r) => r.id)
		};
		expect(etat(faits, donnees.recus, tout)).toEqual({ accordes: 8, enConflit: 4, desynchronises: 0 });
	});
});

describe('the same value written two ways', () => {
	// Values a scan of pasted pages really returned (« 4 » mois vs « quatre », « seconde classe » vs « 2nde classe »).
	const deux = (a: string, b: string): Fait => ({
		id: 'F-x', sujet: 'x', unite: '', verite: null, tranche_par: null,
		enonces: [{ section: 'S-a', valeur: a, citation: a }, { section: 'S-b', valeur: b, citation: b }]
	});
	it('is not a contradiction', () => {
		for (const [a, b] of [['4', 'quatre'], ['seconde classe', '2nde classe'], ['3 000', '3000'], ['0,45', '0.45'], ['Page d’équipe', 'page d’équipe']])
			expect(enConflit(deux(a, b)), `${a} / ${b}`).toBe(false);
	});
	it('still tells real differences apart', () => {
		for (const [a, b] of [['Deux', '3'], ['30', 'un mois'], ['150', '15']]) expect(enConflit(deux(a, b)), `${a} / ${b}`).toBe(true);
	});
	it('leaves nothing to repair on a page that says the decided value in other words', () => {
		const f = { ...deux('quatre', '6'), enonces: [...deux('quatre', '6').enonces, { section: 'S-c', valeur: '4', citation: '4' }] };
		expect(trancher(f, '4', 'rh', []).pages.map((e) => e.section)).toEqual(['S-b']);
	});
});

describe('rechercher', () => {
	it('returns the fact and the path through the nodes', () => {
		expect(rechercher('Quel est le plafond pour un repas ?', donnees)).toEqual({
			faits: ['F-plafond-repas'],
			sections: ['S-frais-politique', 'S-frais-faq', 'S-frais-guide'],
			chemin: ['S-frais-politique', 'S-frais-faq', 'S-frais-guide', 'F-plafond-repas']
		});
	});
	it('returns nothing when no fact matches', () => {
		expect(rechercher('Quelle est la couleur du logo ?', donnees).faits).toEqual([]);
	});
	it('finds the fact of every question already answered, even in other words', () => {
		for (const r of donnees.recus) expect(rechercher(r.question, donnees).faits[0], r.question).toBe(r.fait);
	});
	it('does not answer a question about an unknown subject that shares only a unit', () => {
		expect(rechercher('Combien de jours de formation par an ?', donnees).faits).toEqual([]);
	});
	it('does not answer on one shared word: a question of several words needs two of them in the fact', () => {
		const vca = corpus.vca;
		// "premier" alone used to find the first tie-break rule, "fin" the event's closing time.
		expect(rechercher("C'est quoi le premier prix ?", vca).faits[0]).toBe('F-vca-prix-1');
		expect(rechercher('Comment on rend notre travail à la fin ?', vca).faits).toEqual([]);
		expect(rechercher("C'est quoi le premier prix ?", donnees).faits).toEqual([]);
	});
	it('does not answer a question about a section number, nor one on a word every fact shares', () => {
		// "3.6" is article 3.6, not the "3 à 6 personnes" of the team size; "règlement" names a source, not a fact.
		expect(rechercher('c quoi le règlement 3.6?', corpus.vca).faits).toEqual(['F-vca-confirmation']);
		expect(rechercher('règlement', corpus.vca).faits).toEqual([]);
	});
	it('finds every fact of an article named by its number, the closest to the other words first', () => {
		expect(rechercher('article 7.1 ?', corpus.vca).faits.sort()).toEqual(['F-vca-prix-1', 'F-vca-prix-2', 'F-vca-prix-3']);
		expect(rechercher('le 2e prix dans le 7.1', corpus.vca).faits[0]).toBe('F-vca-prix-2');
		// « 6.2 » is not « 6.2 bis »; an article the brain does not have finds nothing.
		expect(rechercher('article 6.2 ?', corpus.vca).faits).toEqual(['F-vca-grille']);
		expect(rechercher('règlement 6.2 bis', corpus.vca).faits).toEqual(['F-vca-departage']);
		expect(rechercher('et le 9.4 du règlement ?', corpus.vca).faits).toEqual([]);
	});
	it('does not answer the Paris hotel cap to a question about another city', () => {
		expect(rechercher("Combien coûte une nuit d'hôtel à Lyon ?", donnees).faits).toEqual([]);
		expect(rechercher("Plafond d'une nuit d'hôtel à Marseille ?", donnees).faits).toEqual([]);
		expect(rechercher("Combien coûte une nuit d'hôtel à Paris ?", donnees).faits[0]).toBe('F-plafond-hotel');
	});
	it('tells ordinals apart: a short word with a digit counts', () => {
		expect(rechercher('Montant du 3e prix ?', corpus.vca).faits[0]).toBe('F-vca-prix-3');
		// The rules give the 3rd prize to the public's vote: people ask for it under that name.
		expect(rechercher('Le prix du public vaut combien ?', corpus.vca).faits[0]).toBe('F-vca-prix-3');
	});
	it('stays inside the view it is given', () => {
		const frais = donnees.vues.find((v) => v.id === 'frais')!;
		expect(rechercher('télétravail', donnees, frais).faits).toEqual([]);
	});
});

describe('suggerer', () => {
	it('proposes the nodes a new one shares words with, and says which words', () => {
		const s = suggerer('Responsable des notes de frais et des repas', donnees);
		expect(s.length).toBeGreaterThan(0);
		expect(s.length).toBeLessThanOrEqual(5);
		expect(s[0].noeud).toMatch(/frais/);
		expect(s[0].raison).toMatch(/^mots en commun : .*(frai|repa)/);
	});
	it('proposes nothing for words the brain does not know', () => {
		expect(suggerer('xyzzy quux', donnees)).toEqual([]);
	});
});
