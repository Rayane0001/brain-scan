import { describe, expect, it } from 'vitest';
import { centile, mediane, p95 } from './mesures.ts';

describe('centiles (rang le plus proche)', () => {
	it('returns measured values only', () => {
		expect(mediane([5, 1, 3])).toBe(3);
		expect(mediane([4, 1, 3, 2])).toBe(2);
		expect(p95([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 100])).toBe(19);
		expect(p95([7])).toBe(7);
	});
	it('fails loudly on no data or a bad rank', () => {
		expect(() => mediane([])).toThrow('Aucune mesure');
		expect(() => centile([1], 0)).toThrow('Centile invalide');
	});
});
