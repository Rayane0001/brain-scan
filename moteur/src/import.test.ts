import { describe, expect, it } from 'vitest';
import { changements, coller, decouper } from './import';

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

describe('decouper on a real-world page', () => {
	const hugo = `---
title: "Expenses"
description: ignore me
---

Ask @jdoe or write to jane.doe@example.com before booking.

## Meals
Up to 75 USD per day.`;
	const [intro, repas] = decouper('finance/expenses.md', hugo, 'https://h.example', 'c1');

	it('names the page from its front matter and keeps the front matter out of the text', () => {
		expect(intro).toMatchObject({ page: 'Expenses', titre: 'Expenses', url: 'https://h.example/finance/expenses.md#L5-L7' });
		expect(intro.texte).not.toContain('title:');
		expect(repas).toMatchObject({ id: 'S-finance-expenses-meals', url: 'https://h.example/finance/expenses.md#L8-L9' });
	});
	it('removes e-mail addresses and handles', () => {
		expect(intro.texte).toBe('Ask [@ retiré] or write to [adresse retirée] before booking.');
	});
});

describe('decouper on wiki markup', () => {
	it('keeps the words and drops the markup, line by line so line numbers hold', () => {
		const md = '# Frais\n- **$80** per meal, see [the policy](/handbook/x).\n{{% panel header="**Coding**" %}}\n##### Note\nAsk [jane](mailto:jane@x.com).\n{{% /panel %}}';
		const [frais] = decouper('frais.md', md, 'https://h.example', 'c1');
		expect(frais.texte).toBe('- $80 per meal, see the policy.\n\nNote\nAsk jane.');
		expect(frais.url).toBe('https://h.example/frais.md#L1-L6');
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

describe('coller', () => {
	it('cuts pasted text into one document per level-1 heading, each section with its own identifier', () => {
		const sections = coller('# Règlement\nDépôt sur la page d\'équipe.\n## Prix\n3 000 €\n# FAQ\nDépôt par mail à jury@example.org.');
		expect(sections.map((s) => [s.id, s.page])).toEqual([
			['S-document-1-reglement', 'Règlement'],
			['S-document-1-prix', 'Règlement'],
			['S-document-2-faq', 'FAQ']
		]);
		expect(sections[2].texte).toBe('Dépôt par mail à [adresse retirée].');
	});
});
