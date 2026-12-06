import type { ScenarioConstruit } from '@brainscan/moteur/rappel/index.ts';
import type { FormScenario } from '#lib/lab/scenario.ts';

/** The current Lab editor models two source values; keep richer library cases intact. */
export function formulaireDepuisScenario(s: Pick<ScenarioConstruit, 'donnees' | 'resolution'>): FormScenario | null {
	const fait = s.donnees.faits.find((f) => f.id === s.resolution.fait);
	if (!fait || !fait.enonces.length) return null;
	const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
	if (valeurs.length > 2) return null;
	const originale = valeurs.find((v) => v !== s.resolution.valeur) ?? s.resolution.valeur;
	const sections = new Map(s.donnees.sections.map((section) => [section.id, section]));
	return {
		sujet: fait.sujet,
		unite: fait.unite,
		originale,
		corrigee: s.resolution.valeur,
		sources: fait.enonces.map((e) => {
			const section = sections.get(e.section);
			return {
				page: section?.page ?? e.section,
				titre: section?.titre ?? '',
				citation: e.citation,
				valeur: e.valeur === s.resolution.valeur ? 'corrigee' : 'originale'
			};
		}),
		nature: s.resolution.nature,
		decideLe: s.resolution.decideLe,
		effetLe: s.resolution.effetLe ?? '',
		preuvePrecedente: s.resolution.valeurPrecedente !== null,
		effetManquant: s.resolution.nature === 'changement' && s.resolution.effetLe === null,
		sectionInconnue: false,
		exceptions: s.resolution.exceptions.map((e) => ({ ...e }))
	};
}
