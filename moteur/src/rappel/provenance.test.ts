import { describe, expect, it } from 'vitest';
import { donnees } from '../donnees';
import { repondre } from '../moteur.ts';
import { creerRecu, indexerRecus, validerRecu, versTrace } from './index.ts';
import type { EntreeRecu } from './types.ts';

const conflit = donnees.faits.find((f) => f.verite === null && new Set(f.enonces.map((e) => e.valeur)).size > 1)!;
const fait = { ...conflit, verite: conflit.enonces[0].valeur };
const entree: EntreeRecu = {
	question: 'Quel plafond ?', fait, reponse: repondre(fait, donnees.sections),
	destinataire: 'visiteur', date: '2026-12-05', via: 'assistant', origine: 'session'
};
const recu = creerRecu(entree, [], donnees.sections)!;

describe('provenance des reçus', () => {
	it('ne crée aucun reçu pour un refus', () => {
		expect(creerRecu({ ...entree, fait: conflit, reponse: repondre(conflit, donnees.sections) }, [], [])).toBeNull();
	});

	it('gèle le reçu, conserve le commit et évite les collisions avec des identifiants non consécutifs', () => {
		const suivant = creerRecu(entree, [recu], donnees.sections)!;
		const encore = creerRecu(entree, [suivant, recu], donnees.sections)!;
		expect(new Set([recu.id, suivant.id, encore.id]).size).toBe(3);
		expect(recu.commit).toBe(donnees.sections.find((s) => s.id === fait.enonces[0].section)!.commit);
		expect(Object.isFrozen(recu)).toBe(true);
		expect(validerRecu(recu, donnees)).toEqual({ ok: true, recu });
	});

	it('conserve le commit de la réponse si le catalogue a reçu une nouvelle version', () => {
		const catalogue = donnees.sections.map((s) => s.id === recu.section ? { ...s, commit: 'version-suivante' } : s);
		expect(creerRecu(entree, [], catalogue)?.commit).toBe(recu.commit);
	});

	it('refuse une référence absente ou une réponse sans énoncé correspondant', () => {
		expect(() => creerRecu(entree, [], [])).toThrow(/source/);
		expect(() => creerRecu({ ...entree, fait: { ...fait, enonces: [] } }, [], donnees.sections)).toThrow(/source/);
	});

	it.each([
		null, [], 42, {}, { ...recu, section: 'inconnue' }, { ...recu, fait: 'inconnu' },
		{ ...recu, date: '2026-02-29' }, { ...recu, date: 'hier' }, { ...recu, date: undefined },
		{ ...recu, origine: 'inconnue' }, { ...recu, commit: 1 }, { ...recu, destinataire: {} }
	])('refuse le reçu mal formé %j', (brut) => {
		expect(validerRecu(brut, donnees)).toMatchObject({ ok: false });
	});

	it('importe un ancien reçu sans inventer un commit', () => {
		const ancien = donnees.recus[0];
		expect(versTrace(ancien, 'synthetique')).toEqual({ ...ancien, origine: 'synthetique', commit: null });
		expect(versTrace(recu, 'importe')).toEqual(recu);
	});

	it('déduplique par identifiant ou contenu et compte les doublons par fait', () => {
		const index = indexerRecus([recu, { ...recu, question: 'Autre ?' }, { ...recu, id: 'autre' }]);
		expect(index.parFait.get(fait.id)).toEqual([recu]);
		expect(index.doublonsParFait.get(fait.id)).toBe(2);
		expect(index.doublons).toBe(2);
	});
});

it.each([
	['id', 512], ['question', 4096], ['fait', 256], ['valeur_donnee', 1024], ['section', 256],
	['destinataire', 256], ['date', 29], ['via', 256], ['origine', 11], ['commit', 256]
])('refuse le dépassement de longueur du champ %s', (champ, max) => {
	expect(validerRecu({ ...recu, [champ]: 'x'.repeat(max + 1) }, donnees))
		.toEqual({ ok: false, raison: expect.stringContaining(champ + ' dépasse') });
});

it.each(['__proto__', 'constructor', 'prototype'])('refuse la clé propre %s', (cle) => {
	const brut = Object.defineProperty({ ...recu }, cle, { value: null });
	expect(validerRecu(brut, donnees)).toEqual({ ok: false, raison: expect.stringContaining(cle) });
});

it('accepte une question à la longueur maximale', () => {
	expect(validerRecu({ ...recu, question: 'x'.repeat(4096) }, donnees)).toMatchObject({ ok: true });
});
