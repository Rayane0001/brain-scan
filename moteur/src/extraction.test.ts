import { describe, expect, it } from 'vitest';
import { abreger, extraire, lots, type Releve } from './extraction';
import type { Section } from './types';

const section = (id: string, texte: string): Section => ({ id, page: id, titre: id, url: `https://h.example/${id}`, commit: 'c1', texte });
const cartes = section('S-cartes', 'Team meals should not exceed $100 per person.');
const frais = section('S-frais', 'Team events: $80 limit per person per meal.');
const mexique = section('S-mexique', 'Maternity: 12 weeks in Mexico.');
const releve = (r: Partial<Releve>): Releve => ({ cle: 'team_meal_cap', sujet: 'Team meal cap', unite: 'USD', domaine: 'frais', section: '', valeur: '', citation: '', ...r });

describe('lots', () => {
	it('fills batches up to the size, and gives an oversized section its own', () => {
		expect(lots([cartes, frais, mexique], 60).map((l) => l.map((s) => s.id))).toEqual([['S-cartes'], ['S-frais'], ['S-mexique']]);
		expect(lots([cartes, frais, mexique], 1000)).toHaveLength(1);
	});
});

describe('extraire', () => {
	it('groups statements by key, so one key with two values is a contradiction; keys travel to later batches', async () => {
		const vus: string[][] = [];
		const { faits, refuses } = await extraire(
			[cartes, frais],
			async (lot, cles) => {
				vus.push(cles.map((c) => c.cle));
				return lot[0].id === 'S-cartes'
					? [releve({ section: 'S-cartes', valeur: '100', citation: 'should not exceed $100 per person' })]
					: [releve({ section: 'S-frais', valeur: '80', citation: '$80 limit per person per meal' })];
			},
			50
		);
		expect(vus).toEqual([[], ['team_meal_cap']]);
		expect(refuses).toEqual([]);
		expect(faits).toEqual([
			{
				id: 'F-team-meal-cap',
				sujet: 'Team meal cap',
				unite: 'USD',
				domaine: 'frais',
				enonces: [
					{ section: 'S-cartes', valeur: '100', citation: 'should not exceed $100 per person' },
					{ section: 'S-frais', valeur: '80', citation: '$80 limit per person per meal' }
				]
			}
		]);
	});

	it('reads batches at once when it can unify keys afterwards: two names of one rule become one contradiction', async () => {
		let enCours = 0;
		let auPlus = 0;
		const recus: string[][] = [];
		const { faits } = await extraire(
			[cartes, frais, mexique],
			async (lot, cles) => {
				recus.push(cles.map((c) => c.cle));
				auPlus = Math.max(auPlus, ++enCours);
				await new Promise((r) => setTimeout(r, 5));
				enCours--;
				if (lot[0].id === 'S-cartes') return [releve({ cle: 'team_meal_limit', section: 'S-cartes', valeur: '100', citation: 'should not exceed $100 per person' })];
				if (lot[0].id === 'S-frais') return [releve({ section: 'S-frais', valeur: '80', citation: '$80 limit per person per meal' })];
				return [releve({ cle: 'maternity_weeks_mexico', section: 'S-mexique', valeur: '12', citation: '12 weeks in Mexico', unite: 'semaines', domaine: 'rh' })];
			},
			60,
			async (cles) => {
				expect(cles.map((c) => c.cle).sort()).toEqual(['maternity_weeks_mexico', 'team_meal_cap', 'team_meal_limit']);
				return [['team_meal_cap', 'team_meal_limit']];
			}
		);
		expect(auPlus).toBe(3);
		expect(recus).toEqual([[], [], []]);
		expect(faits.map((f) => [f.id, f.enonces.map((e) => e.valeur)])).toEqual([
			['F-team-meal-cap', ['100', '80']],
			['F-maternity-weeks-mexico', ['12']]
		]);
	});

	it('drops a quote that is not in the text, a value missing from its quote, and a section outside the batch', async () => {
		const { faits, refuses } = await extraire([cartes, mexique], async () => [
			releve({ section: 'S-cartes', valeur: '100', citation: 'never exceed $100' }),
			releve({ section: 'S-cartes', valeur: '90', citation: 'should not exceed $100 per person' }),
			releve({ section: 'S-autre', valeur: '12', citation: '12 weeks' }),
			releve({ cle: 'maternity_weeks_mexico', section: 'S-mexique', valeur: '12', citation: '12 weeks in Mexico', unite: 'semaines', domaine: 'rh' })
		]);
		expect(refuses).toHaveLength(3);
		expect(faits.map((f) => f.id)).toEqual(['F-maternity-weeks-mexico']);
	});
});

describe('abreger', () => {
	const fait = (...valeurs: string[]) => ({ id: 'F', sujet: 's', unite: 'jours', domaine: 'autre', enonces: valeurs.map((valeur, i) => ({ section: `S${i}`, valeur, citation: valeur })) });
	const valeurs = (...v: string[]) => abreger([fait(...v)]).flatMap((f) => f.enonces.map((e) => e.valeur));

	it('gives the same value to two pages that say the same thing in more or fewer words', () => {
		expect(valeurs("page d'équipe du site", 'par mail', "page d'équipe")).toEqual(["page d'équipe", 'par mail', "page d'équipe"]);
	});
	it('never merges two different numbers, and drops a value that is a whole sentence', () => {
		expect(valeurs('150', '15')).toEqual(['150', '15']);
		expect(valeurs('les équipes déposent leur projet où elles veulent', '15h00')).toEqual(['15h00']);
		expect(abreger([fait('une phrase bien trop longue pour une valeur')])).toEqual([]);
	});
	it('keeps the unit of bare numbers, and drops it when the value already says it', () => {
		expect(abreger([fait('30', '45')])[0].unite).toBe('jours');
		expect(abreger([fait('30 jours', '45 jours')])[0].unite).toBe('');
	});
});
