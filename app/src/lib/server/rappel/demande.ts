import { error } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import type { Resolution } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau, Fait } from '@brainscan/moteur/types.ts';
import { ouvrirVue } from '../vues.ts';
import { corpusRappel, domainesPublics } from './corpus.ts';

export function dateValide(date: unknown): date is string {
	if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
	const ms = Date.parse(date);
	return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}

export function clesAutorisees(brut: Record<string, unknown>, cles: readonly string[]): void {
	const inconnue = Object.keys(brut).find((k) => !cles.includes(k));
	if (inconnue) error(400, `Champ non autorisé : ${inconnue.slice(0, 40)}`);
}

export type CorpusVue = Pick<DonneesCerveau, 'faits' | 'sections' | 'liens' | 'noeuds'> & { nom: string };

/** The published brain as seen by `?vue=` (public views by default). Dependencies never leave the view. */
export function corpusDeLaVue(request: Request): CorpusVue {
	const vue = new URL(request.url).searchParams.get('vue');
	const domaines = vue === null ? domainesPublics(donnees)
		: ouvrirVue(donnees.vues, vue, request.headers.get('authorization'), env.API_TOKEN).domaines;
	const noeuds = donnees.noeuds.filter((n) => domaines.includes(n.domaine));
	const ids = new Set(noeuds.map((n) => n.id));
	const liens = donnees.liens.filter((l) => ids.has(l.source) && ids.has(l.cible));
	return { ...corpusRappel(donnees, domaines), liens, noeuds, nom: vue ?? 'public' };
}

/** A human decision on a fact of the corpus: the value must be one a page states. */
export function lireDecision(brut: Record<string, unknown>, corpus: CorpusVue): { fait: Fait; resolution: Resolution } {
	const { fait: id, valeur, nature, effetLe, valeurPrecedente, version } = brut;
	if (typeof id !== 'string' || !id) error(400, 'fait doit être un texte.');
	if (typeof valeur !== 'string' || !valeur) error(400, 'valeur doit être un texte.');
	if (nature !== 'correction' && nature !== 'changement') error(400, 'nature doit valoir correction ou changement.');
	if (nature === 'correction' && (effetLe ?? null) !== null) error(400, 'effetLe doit être null pour une correction.');
	if (nature === 'changement' && !dateValide(effetLe)) error(400, 'effetLe doit être une date AAAA-MM-JJ pour un changement.');
	if (valeurPrecedente !== undefined && valeurPrecedente !== null && typeof valeurPrecedente !== 'string') error(400, 'valeurPrecedente invalide.');
	if (version !== undefined && (!Number.isInteger(version) || (version as number) < 1 || (version as number) > 1e6)) error(400, 'version invalide.');
	const fait = corpus.faits.find((f) => f.id === id);
	if (!fait) error(404, 'Fait inconnu dans cette vue.');
	const valeurs = new Set(fait.enonces.map((e) => e.valeur));
	if (!valeurs.has(valeur)) error(400, 'Cette valeur n’est énoncée par aucune page de ce fait.');
	if (typeof valeurPrecedente === 'string' && !valeurs.has(valeurPrecedente)) error(400, 'valeurPrecedente n’est énoncée par aucune page.');
	return {
		fait,
		resolution: {
			fait: fait.id, valeur, par: 'api', decideLe: new Date().toISOString().slice(0, 10), nature,
			effetLe: nature === 'changement' ? effetLe as string : null, valeurPrecedente: (valeurPrecedente as string | null | undefined) ?? null,
			exceptions: [], version: (version as number | undefined) ?? 1
		}
	};
}
