import { describe, expect, it } from 'vitest';
import { extraire, lots, type Releve } from './extraction';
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
