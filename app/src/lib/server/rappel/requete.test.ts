import { expect, it } from 'vitest';
import { construireRequete, type ContextePatch } from './requete.ts';
import { CONSIGNE } from './rediger.ts';

const patch: ContextePatch = {
	sujet: 'Télétravail', unite: 'jours', valeurDecidee: '3', ancienneValeur: '2',
	section: { ref: 'section:S-rh-livret', page: 'Livret', titre: 'Télétravail' }, passage: '2 jours par semaine'
};

it('builds one request object per purpose: data only in the user message, capped tokens, strict schema', () => {
	const r = construireRequete('patch', patch);
	expect(r).toMatchObject({ but: 'patch', utilisateur: JSON.stringify(patch), maxTokens: 600 });
	expect(r.schema).toMatchObject({ additionalProperties: false, required: ['propose'] });
	expect(r.systeme).toMatch(/non fiable/);
	expect(construireRequete('correction', {} as never).systeme).toBe(CONSIGNE);
	const rapport = construireRequete('rapport', {} as never);
	expect(rapport.maxTokens).toBeLessThanOrEqual(1500);
	// The model is told the lengths the code enforces: a real model overran them when it was not.
	expect(rapport.systeme).toMatch(/resume en deux phrases \(quatre cents caractères au plus\)/);
	expect(rapport.systeme).toMatch(/jamais un nombre en lettres/);
	expect(rapport.systeme).toMatch(/emploie « pourrait » ou « pourraient »/);
	expect(rapport.schema).toMatchObject({ required: ['resume', 'explication', 'hypotheses', 'plan', 'prevention'] });
});
