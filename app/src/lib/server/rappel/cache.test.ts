import { expect, it } from 'vitest';
import { cleCache, creerCache, type CleCache } from './cache.ts';

const base: CleCache = { corpus: 'public', incident: 'I-1', version: 1, preuves: { a: 'Alice' }, fournisseur: 'h', modele: 'm', but: 'rapport' };

it('keys are stable digests that change with every part and reveal nothing', async () => {
	const cle = await cleCache(base);
	expect(cle).toMatch(/^[0-9a-f]{64}$/);
	expect(await cleCache({ ...base })).toBe(cle);
	for (const variante of [{ corpus: 'x' }, { incident: 'I-2' }, { version: 2 }, { preuves: { a: 'Bob' } }, { fournisseur: 'k' }, { modele: 'n' }, { but: 'patch' as const }]) {
		expect(await cleCache({ ...base, ...variante })).not.toBe(cle);
	}
});

it('isolates identical incident IDs and views across corpora', async () => {
	const nordia = await cleCache({ ...base, corpus: 'nordia:public', incident: 'F-same' });
	const gitlab = await cleCache({ ...base, corpus: 'gitlab:public', incident: 'F-same' });
	expect(gitlab).not.toBe(nordia);
});

it('evicts the least recently used entry and expires old ones', () => {
	let t = 0;
	const c = creerCache<number>({ max: 2, dureeMs: 100, maintenant: () => t });
	c.ecrire('a', 1); c.ecrire('b', 2);
	expect(c.lire('a')).toBe(1);
	c.ecrire('c', 3);
	expect([c.lire('a'), c.lire('b'), c.lire('c')]).toEqual([1, undefined, 3]);
	t = 100;
	expect(c.lire('a')).toBeUndefined();
});
