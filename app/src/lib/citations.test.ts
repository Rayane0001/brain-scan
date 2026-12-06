import { describe, expect, it } from 'vitest';
import { decouperCitations, phrase } from './citations.ts';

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

describe('phrase', () => {
	it('keeps only the sentence around the quote, with its full stop', () => {
		expect(phrase('Bienvenue. Le plafond est de 28 € par repas, sur justificatif. Voir la FAQ.', '28 € par repas')).toEqual([
			'Le plafond est de ',
			'28 € par repas',
			', sur justificatif.'
		]);
	});
	it('cuts a Markdown list flattened to text at its items and bold markers', () => {
		const texte = 'room rentals. - Team meals of up to 20 people which should not exceed $100 per person **Gifts** - Gifts up to $125.';
		expect(phrase(texte, 'not exceed $100 per person')).toEqual(['Team meals of up to 20 people which should ', 'not exceed $100 per person', '']);
	});
	it('clips a sentence still too long on each side', () => {
		const [avant, , apres] = phrase(`${'mot '.repeat(80)}28 € ${'mot '.repeat(80)}`, '28 €', 20);
		expect(avant).toMatch(/^… (mot )+$/);
		expect(apres).toMatch(/^( mot)+ …$/);
	});
	it('fails loudly on a quote that is not in the passage', () => {
		expect(() => phrase('Le plafond est de 28 €.', '20 €')).toThrow('20 €');
	});
});
