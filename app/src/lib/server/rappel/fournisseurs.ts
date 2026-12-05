import type { RequestEvent } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { autoriser } from '../limite.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';
import { configDepuisEnv, fournisseurOpenAI } from './openai.ts';

export type FournisseurChoisi = { fournisseur: FournisseurIA; nom: string; modele: string; delaiMs: number };

let appels = 0;

/**
 * Provider for the report and patch purposes. Only the OpenAI-compatible gateway can return their schemas today;
 * the Anthropic path (ia.ts) is fixed to the correction schema until it takes a request built by construireRequete.
 */
export function fournisseurAnalyse(event: RequestEvent): FournisseurChoisi | null {
	if (!env.RAPPEL_IA_BASE_URL?.trim()) return null;
	const config = configDepuisEnv(env);
	if (!config) return null;
	const compatible = fournisseurOpenAI(config);
	return {
		nom: new URL(config.baseUrl).host, modele: config.modele, delaiMs: config.timeoutMs + 1000,
		fournisseur: {
			completer(requete) {
				if (!autoriser(event.getClientAddress())) throw new ErreurIA('limite', 'Trop de demandes en une minute. Réessayez dans un instant.');
				if (appels >= config.maxAppels) throw new ErreurIA('limite', 'Plafond d’appels Rappel atteint pour cette instance.');
				appels++;
				return compatible.completer(requete);
			}
		}
	};
}
