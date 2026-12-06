import { expect, it } from 'vitest';
import { creerLimiteur } from './limites.ts';

it('slides the per-client window and keeps clients apart', () => {
	let t = 0;
	const l = creerLimiteur({ parClient: 2, fenetreMs: 1000, maxAppels: 100, maintenant: () => t });
	expect([l.autoriser('a').ok, l.autoriser('a').ok, l.autoriser('a').ok]).toEqual([true, true, false]);
	expect(l.autoriser('b').ok).toBe(true);
	t = 999;
	expect(l.autoriser('a').ok).toBe(false);
	t = 1001;
	expect(l.autoriser('a').ok).toBe(true);
});

it('stops every client once the global cap is reached', () => {
	const l = creerLimiteur({ parClient: 10, fenetreMs: 1000, maxAppels: 2 });
	expect([l.autoriser('a').ok, l.autoriser('b').ok]).toEqual([true, true]);
	expect(l.autoriser('c')).toEqual({ ok: false, raison: expect.stringMatching(/Plafond/) });
});

it('a refused call does not consume the global cap', () => {
	const l = creerLimiteur({ parClient: 1, fenetreMs: 1000, maxAppels: 2 });
	l.autoriser('a');
	expect(l.autoriser('a').ok).toBe(false);
	expect(l.autoriser('b').ok).toBe(true);
});
