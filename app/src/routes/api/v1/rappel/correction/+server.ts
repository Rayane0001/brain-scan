import { error, json } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { analyserImpact, contexteCorrection, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
import type { Resolution } from '@brainscan/moteur/rappel/index.ts';
import { creerLimiteur, type Limiteur } from '#lib/server/rappel/limites.ts';
import { configDepuisEnv, fournisseurOpenAI } from '#lib/server/rappel/openai.ts';
import { rediger } from '#lib/server/rappel/rediger.ts';
import type { RequestHandler } from './$types';

const TAILLE_MAX = 4096;
const CLES = new Set(['fait', 'valeur', 'cible', 'nature', 'effetLe', 'sortieInjectee']);
const date = /^\d{4}-\d{2}-\d{2}$/;

type Demande = {
	fait: string; valeur: string; cible: 'page' | 'personne'; nature: Resolution['nature']; effetLe: string | null;
	injection?: { sortie: unknown };
};

function lireDemande(brut: unknown): Demande | string {
	if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return 'Le corps doit être un objet JSON.';
	const inconnue = Object.keys(brut).find((k) => !CLES.has(k));
	if (inconnue) return `Champ non autorisé : ${inconnue}`;
	const { fait, valeur, cible, nature, effetLe } = brut as Record<string, unknown>;
	if (typeof fait !== 'string' || !fait) return 'fait doit être un texte.';
	if (typeof valeur !== 'string' || !valeur) return 'valeur doit être un texte.';
	if (cible !== 'page' && cible !== 'personne') return 'cible doit valoir page ou personne.';
	if (nature !== 'correction' && nature !== 'changement') return 'nature doit valoir correction ou changement.';
	if (nature === 'correction' && effetLe !== null) return 'effetLe doit être null pour une correction.';
	if (nature === 'changement' && (typeof effetLe !== 'string' || !date.test(effetLe) || Number.isNaN(Date.parse(effetLe)))) {
		return 'effetLe doit être une date AAAA-MM-JJ pour un changement.';
	}
	return {
		fait, valeur, cible, nature, effetLe: effetLe as string | null,
		...(Object.hasOwn(brut, 'sortieInjectee') ? { injection: { sortie: (brut as Record<string, unknown>).sortieInjectee } } : {})
	};
}

let limiteur: Limiteur | null = null;

// Drafts a correction message around the published brain's values. The client names a fact and one
// of its stated values; citation, source and forbidden values come from the data, never from the request.
export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (Number(request.headers.get('content-length') ?? 0) > TAILLE_MAX) error(413, 'Requête trop volumineuse.');
	const texte = await request.text();
	if (new TextEncoder().encode(texte).length > TAILLE_MAX) error(413, 'Requête trop volumineuse.');
	let brut: unknown;
	try {
		brut = JSON.parse(texte);
	} catch {
		error(400, 'Corps JSON invalide.');
	}
	const demande = lireDemande(brut);
	if (typeof demande === 'string') error(400, demande);

	const fait = donnees.faits.find((f) => f.id === demande.fait);
	if (!fait) error(404, `Fait inconnu : ${demande.fait}`);
	const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
	if (!valeurs.includes(demande.valeur)) error(400, `« ${demande.valeur} » n’est énoncé par aucune page de ce fait.`);

	const resolution: Resolution = {
		fait: fait.id, valeur: demande.valeur, par: 'api', decideLe: new Date().toISOString().slice(0, 10),
		nature: demande.nature, effetLe: demande.effetLe, valeurPrecedente: null, exceptions: [], version: 1
	};
	const impact = analyserImpact(donnees, resolution, indexerRecus([]), new Set());
	const contexte = contexteCorrection(impact, resolution, demande.cible, donnees);

	const config = configDepuisEnv(env);
	if (config) limiteur ??= creerLimiteur({ parClient: 5, fenetreMs: 60_000, maxAppels: config.maxAppels });
	return json(await rediger(contexte, valeurs.filter((v) => v !== demande.valeur), {
		ia: config && limiteur ? { fournisseur: fournisseurOpenAI(config), limiteur, client: getClientAddress() } : null,
		injection: demande.injection
	}));
};
