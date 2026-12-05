import { describe, expect, it } from 'vitest';
import { changements, decouper } from './import';

const page = `# Politique de frais

Intro de la politique.

## Repas
Le plafond est de 28 € par repas.

\`\`\`
## pas un titre
\`\`\`

## Vide

## Repas
Deuxième passage sur les repas.`;

describe('decouper', () => {
	const sections = decouper('rh/frais.md', page, 'https://wiki.example/blob/main', 'abc123');

	it('cuts at headings, skips empty ones and ignores headings inside code', () => {
		expect(sections.map((s) => s.titre)).toEqual(['Politique de frais', 'Repas', 'Repas']);
		expect(sections[1].texte).toContain('## pas un titre');
	});
	it('gives stable unique ids and urls to the exact lines', () => {
		expect(sections.map((s) => s.id)).toEqual(['S-rh-frais-politique-de-frais', 'S-rh-frais-repas', 'S-rh-frais-repas-2']);
		expect(sections[1]).toMatchObject({
			page: 'Politique de frais',
			url: 'https://wiki.example/blob/main/rh/frais.md#L5-L11',
			commit: 'abc123'
		});
	});
});

describe('changements', () => {
	it('re-reads only new or modified sections', () => {
		expect(changements({ a: '1', b: '2', c: '3' }, { a: '1', b: '9', d: '4' })).toEqual({
			aLire: ['b', 'd'],
			inchangees: ['a'],
			supprimees: ['c']
		});
	});
});
