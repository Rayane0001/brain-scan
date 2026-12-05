import { expect, it } from 'vitest';
import { preparerClassement } from './temporel.ts';
import type { RecuTrace, Resolution } from './types.ts';

const resolution: Resolution = {
	fait: 'plafond', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'changement',
	effetLe: '2026-12-05', valeurPrecedente: '20', exceptions: [], version: 1
};
const recu: RecuTrace = {
	id: 'recu', fait: 'plafond', valeur_donnee: '20', date: '2026-12-04', question: 'Plafond ?',
	section: 'guide', origine: 'importe', commit: null, via: 'assistant', destinataire: 'visiteur'
};

it.each([
	['2026-12-04', 'perime'], ['2026-12-05', 'errone'], ['2026-12-06', 'errone'],
	['2026-12-05T00:01:00+01:00', 'errone'], ['', 'incertain'], ['2026-02-31', 'incertain']
])('classe une ancienne valeur communiquée le %s : %s', (date, attendu) => {
	expect(preparerClassement(resolution)({ ...recu, date })).toBe(attendu);
});

it.each([{ effetLe: null }, { effetLe: 'demain' }, { valeurPrecedente: null }])(
	'exige des preuves pour dater un changement (%j)', (changement) => {
		const classer = preparerClassement({ ...resolution, ...changement });
		expect(classer(recu)).toBe('incertain');
		expect(classer({ ...recu, valeur_donnee: '17' })).toBe('incertain');
	}
);

it('classe les valeurs inconnues quand la règle applicable est établie', () => {
	const classer = preparerClassement(resolution);
	expect(classer({ ...recu, valeur_donnee: '17' })).toBe('errone');
	expect(classer({ ...recu, valeur_donnee: '28', date: '2026-12-05' })).toBe('juste');
});

it('applique une correction rétroactive et préserve seulement les exceptions exactes', () => {
	const classer = preparerClassement({
		...resolution, nature: 'correction', effetLe: null, valeurPrecedente: null,
		exceptions: [{ destinataire: 'visiteur', valeur: '20', motif: 'Accord individuel' }]
	});
	expect(classer(recu)).toBe('exception');
	expect(classer({ ...recu, valeur_donnee: '21' })).toBe('errone');
	expect(classer({ ...recu, destinataire: 'autre' })).toBe('errone');
	expect(classer({ ...recu, valeur_donnee: '28' })).toBe('juste');
	expect(classer({ ...recu, date: '' })).toBe('invalide');
});

it('reconnaît la valeur décidée communiquée avant son entrée en vigueur', () => {
	expect(preparerClassement(resolution)({ ...recu, valeur_donnee: '28' })).toBe('juste');
});
