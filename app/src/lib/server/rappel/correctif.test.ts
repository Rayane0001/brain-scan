import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import type { Resolution } from '@brainscan/moteur/rappel/index.ts';
import { proposerCorrectif } from './correctif.ts';

const cas = (faitId: string, valeur: string, sectionId: string) => {
	const fait = donnees.faits.find((f) => f.id === faitId)!;
	const section = donnees.sections.find((s) => s.id === sectionId)!;
	const resolution: Resolution = { fait: faitId, valeur, par: 't', decideLe: '2026-12-05', nature: 'correction', effetLe: null, valeurPrecedente: null, exceptions: [], version: 1 };
	return { fait, section, resolution };
};
const ia = (sortie: unknown) => ({ fournisseur: { completer: async () => typeof sortie === 'string' ? sortie : JSON.stringify(sortie) } });

describe.each([
	['F-teletravail', '3', 'S-rh-livret', '2 jours par semaine', '3 jours par semaine'],
	['F-plafond-hotel', '150', 'S-voyages-hotels', '130 € la nuit', '150 € la nuit'],
	['F-periode-essai', '3', 'S-rh-contrat', 'période d\'essai de 4 mois', 'période d\'essai de 3 mois']
])('proposerCorrectif %s=%s on %s', (faitId, valeur, sectionId, avant, apres) => {
	const { fait, section, resolution } = cas(faitId, valeur, sectionId);

	it('accepts the value swap, with section, commit and original taken from the data', async () => {
		const r = await proposerCorrectif(section, resolution, fait, { ia: ia({ propose: apres }), delaiMs: 100 });
		expect(r).toMatchObject({ mode: 'ia', valeur: { section: sectionId, commit: section.commit, original: avant, propose: apres } });
		expect(r.diff!.filter((d) => d.genre !== 'egal').map((d) => d.texte)).toHaveLength(2);
		expect(r.unifie).toContain(`+${apres}`);
		expect(r.contexte).toMatchObject({ passage: avant, valeurDecidee: valeur });
	});

	it.each([
		['an unrelated change', { propose: `${apres} (sauf exception)` }],
		['extra fields', { propose: apres, original: 'autre chose' }],
		['a non-string', { propose: 3 }],
		['non-JSON', 'je propose ceci']
	])('falls back to the deterministic swap on %s', async (_, sortie) => {
		const r = await proposerCorrectif(section, resolution, fait, { ia: ia(sortie), delaiMs: 100 });
		expect(r).toMatchObject({ mode: 'secours', validation: { ok: true }, valeur: { original: avant, propose: apres } });
		expect(r.brouillonRejete).not.toBeNull();
	});
});

it('validates an injected patch without a provider', async () => {
	const { fait, section, resolution } = cas('F-longueur-mdp', '14', 'S-secu-complexite');
	const r = await proposerCorrectif(section, resolution, fait, { ia: null, injection: { sortie: { propose: 'au moins 14 caractères' } }, delaiMs: 100 });
	expect(r).toMatchObject({ mode: 'injecte', tentative: 'injectee', valeur: { propose: 'au moins 14 caractères' } });
});

it('refuses loudly when no deterministic patch exists (page already at the decided value)', async () => {
	const { fait, section, resolution } = cas('F-teletravail', '3', 'S-rh-accord');
	await expect(proposerCorrectif(section, resolution, fait, { ia: null, delaiMs: 100 })).rejects.toThrow();
});
