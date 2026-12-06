import { expect, it } from 'vitest';
import { donnees } from '../donnees';
import { trancher } from '../moteur.ts';
import { instantaneReponses, verifierApresResolution } from './index.ts';
import type { Resolution } from './types.ts';

const decision: Resolution = {
	fait: 'F-plafond-repas', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
};
const avant = instantaneReponses(donnees.faits, donnees.sections);
// A described answer names its source the way a reader knows it: page, section, version.
const source = (id: string) => {
	const s = donnees.sections.find((s) => s.id === id)!;
	return `${s.page} · ${s.titre} · version ${s.commit}`;
};
const faits = donnees.faits.map((f) => f.id === decision.fait ? trancher(f, '28', 'finance', []).fait : f);

it('vérifie la valeur, sa source, les refus, les réponses indépendantes et le nouveau reçu', () => {
	const resultats = verifierApresResolution(donnees, faits, decision, avant);
	expect(resultats.map(({ nom, obtenu, ok }) => ({ nom, obtenu, ok }))).toEqual([
		{ nom: 'Réponse au fait décidé', obtenu: `28 € · ${source('S-frais-politique')}`, ok: true },
		{ nom: 'F-teletravail', obtenu: 'Refus pour conflit', ok: true },
		{ nom: 'F-rotation-mdp', obtenu: `90 jours · ${source('S-secu-mdp')}`, ok: true },
		{ nom: 'F-divulgation', obtenu: `90 jours · ${source('S-secu-failles')}`, ok: true },
		{ nom: 'F-plafond-hotel', obtenu: 'Refus pour conflit', ok: true },
		{ nom: 'F-delai-notes', obtenu: `30 jours · ${source('S-frais-delais')}`, ok: true },
		{ nom: 'F-indemnite-km', obtenu: `0,45 € par km · ${source('S-frais-km')}`, ok: true },
		{ nom: 'F-periode-essai', obtenu: 'Refus pour conflit', ok: true },
		{ nom: 'F-conges', obtenu: `25 jours ouvrés · ${source('S-rh-conges')}`, ok: true },
		{ nom: 'F-longueur-mdp', obtenu: 'Refus pour conflit', ok: true },
		{ nom: 'F-delai-incident', obtenu: `24 heures · ${source('S-secu-incidents')}`, ok: true },
		{ nom: 'F-sauvegardes', obtenu: `35 jours · ${source('S-it-sauvegardes')}`, ok: true },
		{ nom: 'Reçu après la décision', obtenu: 'juste', ok: true }
	]);
});

it('attend une réponse juste après la prise d’effet d’un changement futur', () => {
	const resultats = verifierApresResolution(donnees, faits, {
		...decision, nature: 'changement', effetLe: '2026-12-10', valeurPrecedente: '20'
	}, avant);
	expect(resultats.at(-1)).toMatchObject({ attendu: 'juste', obtenu: 'juste', ok: true });
});

it('détecte une mauvaise valeur, un conflit résolu par erreur et une autre source sur un fait indépendant', () => {
	const modifies = faits.map((f) => {
		if (f.id === decision.fait) return { ...f, verite: '20' };
		if (f.id === 'F-teletravail') return { ...f, verite: '2' };
		if (f.id === 'F-rotation-mdp') return { ...f, enonces: [...f.enonces].reverse() };
		return f;
	});
	const resultats = verifierApresResolution(donnees, modifies, decision, avant);
	expect(resultats.map(({ nom }) => nom)).toEqual(['Réponse au fait décidé',
		...donnees.faits.filter((f) => f.id !== decision.fait).map((f) => f.id), 'Reçu après la décision']);
	expect(resultats.filter(({ ok }) => !ok).map(({ nom }) => nom)).toEqual([
		'Réponse au fait décidé', 'F-teletravail', 'F-rotation-mdp', 'Reçu après la décision'
	]);
	expect(resultats[0]).toMatchObject({ attendu: `28 € · ${source('S-frais-politique')}` });
});

it('détecte la bonne valeur associée à une source qui ne l’atteste pas', () => {
	const modifies = faits.map((f) => f.id === decision.fait
		? { ...f, enonces: [{ section: 'S-frais-faq', valeur: '28', citation: '28 €' }, ...f.enonces] }
		: f);
	const resultats = verifierApresResolution(donnees, modifies, decision, avant);
	expect(resultats[0]).toMatchObject({ obtenu: `28 € · ${source('S-frais-faq')}`, ok: false });
	expect(resultats.at(-1)).toMatchObject({ ok: false });
});
