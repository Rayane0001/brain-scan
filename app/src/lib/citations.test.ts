import { describe, expect, it } from 'vitest';
import { decouperCitations } from './citations.ts';

describe('decouperCitations', () => {
	it('marks each quote where it stands and keeps the rest as plain text', () => {
		expect(decouperCitations('Le plafond est de 28 € par repas, sur justificatif.', ['28 € par repas'])).toEqual([
			{ texte: 'Le plafond est de ', cite: false },
			{ texte: '28 € par repas', cite: true },
			{ texte: ', sur justificatif.', cite: false }
		]);
	});
	it('ignores a quote that is not in the text, and one overlapping another', () => {
		expect(decouperCitations('tous les 90 jours', ['tous les 90 jours', '90 jours', 'absent'])).toEqual([
			{ texte: 'tous les 90 jours', cite: true }
		]);
	});
});
