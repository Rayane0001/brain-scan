import { describe, expect, it } from 'vitest';
import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
import { contient, correctionValide, corrigerPassage, couper, messageRappel } from './reparation.ts';

const fait = donnees.faits.find((f) => f.id === 'F-plafond-repas')!;
const perime = fait.enonces.find((e) => e.valeur === '20')!;
const section = donnees.sections.find((s) => s.id === perime.section)!;

describe('contient', () => {
	it('finds a value only when it stands alone', () => {
		expect(contient('plafond de 20 € par repas', '20')).toBe(true);
		expect(contient('depuis 2026, 120 € par mois', '20')).toBe(false);
		expect(contient('é20 puis 𝒜20', '20')).toBe(false);
		expect(contient('4x20, puis 20', '20')).toBe(true);
	});

	it('takes the value literally, never as a pattern', () => {
		expect(contient('taux (1.5) ici', '(1.5)')).toBe(true);
		expect(contient('taux 1x5 ici', '1.5')).toBe(false);
	});

	it('cuts a text around the standalone value, not around a longer number', () => {
		expect(couper('En 2026 : 20 € par repas', '20')).toEqual(['En 2026 : ', '20', ' € par repas']);
		expect(couper('rien ici', '20')).toEqual(['rien ici', '', '']);
	});
});

describe('the guard on a corrected passage', () => {
	it('accepts the fix of every outdated page, in every brain', () => {
		for (const donnees of Object.values(corpus)) for (const f of donnees.faits) {
			const valeurs = [...new Set(f.enonces.map((e) => e.valeur))];
			for (const verite of valeurs) {
				for (const enonce of f.enonces.filter((e) => e.valeur !== verite)) {
					const page = donnees.sections.find((s) => s.id === enonce.section)!;
					expect(correctionValide(corrigerPassage(page, enonce, verite), enonce, verite, page.texte)).toBe(true);
				}
			}
		}
	});

	it('rejects a text that still carries the old value, even to say it changed', () => {
		expect(correctionValide('Le plafond passe de 20 € à 28 € par repas.', perime, '28', section.texte)).toBe(false);
	});

	it('rejects a text that does not state the decided value', () => {
		expect(correctionValide('Le plafond a été relevé.', perime, '28', section.texte)).toBe(false);
	});

	it('accepts a rule in words fixed by deleting the words that granted the old one, never a number left out', () => {
		const avant = 'If you need to travel immediately or have already travelled, apply within 90 days.';
		const permis = { section: 'S', valeur: 'have already travelled', citation: 'or have already travelled' };
		expect(correctionValide('If you need to travel immediately, apply within 90 days.', permis, 'does not apply', avant)).toBe(true);
		expect(correctionValide(avant, permis, 'does not apply', avant)).toBe(false);
		expect(correctionValide('Le plafond a été relevé.', perime, '28', section.texte)).toBe(false);
	});

	it('accepts a reworded text with the decided value only', () => {
		const original = `En 2026, ${perime.citation}.`;
		expect(correctionValide('En 2026, un repas en déplacement est remboursé jusqu’à 28 €.', perime, '28', original)).toBe(true);
	});

	it('rejects a rewording that changes another number in the passage', () => {
		const citation = '20 € par repas, 2 repas par jour.';
		const enonce = { ...perime, citation };
		expect(correctionValide('Le plafond est de 28 € par repas, 3 repas par jour.', enonce, '28')).toBe(false);
		expect(correctionValide('La limite est de 2 repas par jour, chacun à 28 €.', enonce, '28')).toBe(true);
		expect(correctionValide('La limite est de 2 repas à 28 € par jour.', perime, '28', `${perime.citation}. 2 repas, 2 jours.`)).toBe(false);
		expect(correctionValide('28 € par repas, 2,5 repas par jour.', enonce, '28')).toBe(false);
		expect(correctionValide('28 € par repas, trois repas par jour.', { ...enonce, citation: '20 € par repas, deux repas par jour.' }, '28')).toBe(false);
	});

	it('uses the wording written ahead where swapping words would break the sentence', () => {
		const depot = corpus.vca.faits.find((f) => f.id === 'F-vca-depot')!;
		const parMail = depot.enonces.find((e) => e.valeur === 'par mail')!;
		const page = corpus.vca.sections.find((s) => s.id === parMail.section)!;
		expect(corrigerPassage(page, parMail, "page d'équipe")).toContain("dépose son projet sur sa page d'équipe du site de l'événement au plus tard");
		const surLaPage = depot.enonces.find((e) => e.section === 'S-faq-comment-les-projets-sont-ils-juges')!;
		const texte = corrigerPassage(corpus.vca.sections.find((s) => s.id === surLaPage.section)!, surLaPage, 'par mail');
		expect(texte).toContain('la version envoyée par mail');
		expect(texte).not.toContain('sur la par mail');
	});

	it('keeps the rest of the passage untouched', () => {
		expect(corrigerPassage(section, perime, '28')).toBe(section.texte.replace('20 €', '28 €'));
	});
});

describe('messageRappel', () => {
	it('names the value given, the value in force and its source', () => {
		const recu = donnees.recus.find((r) => r.fait === fait.id && r.valeur_donnee === '20')!;
		const source = donnees.sections.find((s) => s.id === 'S-frais-politique')!;
		const texte = messageRappel(recu, { ...fait, verite: '28' }, source);
		expect(texte).toContain('20 €');
		expect(texte).toContain('28 €');
		expect(texte).toContain(source.page);
	});
});
