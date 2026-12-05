import type { RequestEvent } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { iaBranchee, ouvrir } from '../acces.ts';
import { MODELE } from '../ia.ts';
import { autoriser } from '../limite.ts';
import { fournisseurAnthropic } from './anthropic.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';
import { configDepuisEnv, fournisseurOpenAI, maxAppelsDepuisEnv } from './openai.ts';

export type FournisseurChoisi = { fournisseur: FournisseurIA; nom: string; modele: string; delaiMs: number };

// One counter for every Rappel purpose (correction, report, patch) in this isolate.
let appels = 0;
function compter(max: number) {
	if (appels >= max) throw new ErreurIA('limite', 'Plafond d’appels Rappel atteint pour cette instance.');
	appels++;
}

/** The OpenAI-compatible gateway when configured, else the assistant's default model (NVIDIA), else null (deterministic). */
export function fournisseurRappel(event: RequestEvent): FournisseurChoisi | null {
	if (env.RAPPEL_IA_BASE_URL?.trim()) {
		const config = configDepuisEnv(env);
		if (!config) return null;
		const compatible = fournisseurOpenAI(config);
		return {
			nom: new URL(config.baseUrl).host, modele: config.modele, delaiMs: config.timeoutMs + 1000,
			fournisseur: {
				async completer(requete) {
					if (!autoriser(event.getClientAddress())) throw new ErreurIA('limite', 'Trop de demandes en une minute. Réessayez dans un instant.');
					compter(config.maxAppels);
					return compatible.completer(requete);
				}
			}
		};
	}
	if (!iaBranchee()) return null;
	const max = maxAppelsDepuisEnv(env);
	return {
		nom: 'nvidia', modele: MODELE, delaiMs: 61_000,
		fournisseur: fournisseurAnthropic(() => {
			const client = ouvrir(event);
			compter(max);
			return client;
		})
	};
}
