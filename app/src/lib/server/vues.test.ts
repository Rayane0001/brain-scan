import { isHttpError } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import type { Vue } from '@brainscan/moteur/types.ts';
import { corpsJson, laQuestion, ouvrirVue } from './vues.ts';

const vues: Vue[] = [
	{ id: 'demo', nom: 'Démo', domaines: ['frais'], publique: true },
	{ id: 'rh', nom: 'RH', domaines: ['rh'], publique: false }
];
const statut = (f: () => unknown) => {
	try {
		f();
	} catch (e) {
		if (isHttpError(e)) return e.status;
		throw e;
	}
	return 200;
};

describe('ouvrirVue', () => {
	it('opens a public view to anyone', () => {
		expect(statut(() => ouvrirVue(vues, 'demo', null, undefined))).toBe(200);
	});
	it('refuses a private view without the right token', () => {
		expect(statut(() => ouvrirVue(vues, 'rh', null, 's3cret'))).toBe(401);
		expect(statut(() => ouvrirVue(vues, 'rh', 'Bearer s3cre', 's3cret'))).toBe(401);
		expect(statut(() => ouvrirVue(vues, 'rh', 'Bearer s3cret', 's3cret'))).toBe(200);
	});
	it('says so when a private view has no token configured, instead of opening it', () => {
		expect(statut(() => ouvrirVue(vues, 'rh', 'Bearer ', undefined))).toBe(503);
	});
	it('does not know a view that does not exist', () => {
		expect(statut(() => ouvrirVue(vues, 'nope', null, undefined))).toBe(404);
	});
});

describe('inputs', () => {
	it('rejects an empty or oversized question', () => {
		expect(statut(() => laQuestion(new URL('https://x/?q=%20')))).toBe(400);
		expect(statut(() => laQuestion(new URL(`https://x/?q=${'a'.repeat(301)}`)))).toBe(400);
		expect(laQuestion(new URL('https://x/?q=plafond%20repas'))).toBe('plafond repas');
	});
	it('turns a malformed body into a 400', async () => {
		for (const corps of ['{', 'null', '[1]']) {
			const e = await corpsJson(new Request('https://x', { method: 'POST', body: corps })).catch((x) => x);
			expect(isHttpError(e) && e.status).toBe(400);
		}
	});
	it('rejects an oversize body before parse when maxOctets is set (agent uses 2 MiB)', async () => {
		const e = await corpsJson(new Request('https://x', { method: 'POST', body: 'x'.repeat(100), headers: { 'content-length': '100' } }), 10).catch(
			(x) => x
		);
		expect(isHttpError(e) && e.status).toBe(413);
	});
});
