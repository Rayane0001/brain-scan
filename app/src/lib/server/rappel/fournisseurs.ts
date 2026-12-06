import type { RequestEvent } from '@sveltejs/kit';
import * as env from '$app/env/private';
import { iaBranchee, ouvrir } from '../acces.ts';
import { MODELE } from '../ia.ts';
import { autoriser } from '../limite.ts';
import { fournisseurAssistant } from './assistant.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';
import { configDepuisEnv, fournisseurOpenAI, maxAppelsDepuisEnv } from './openai.ts';

export type FournisseurChoisi = { fournisseur: FournisseurIA; nom: string; modele: string; delaiMs: number };

// One counter for every Rappel purpose (correction, report, patch) in this isolate.
let appels = 0;
function compter(max: number) {
	if (appels >= max) throw new ErreurIA('limite', 'Plafond d’appels Rappel atteint pour cette instance.');
	appels++;
}

/**
 * OpenAI-compatible gateway when RAPPEL_IA_* is valid; else the assistant's NVIDIA client; else null.
 * Misconfigured RAPPEL_IA_* never throws: configDepuisEnv returns null and we fall through.
 */
export function fournisseurRappel(event: RequestEvent): FournisseurChoisi | null {
	const config = configDepuisEnv(env as Record<string, string | undefined>);
	if (config) {
		const compatible = fournisseurOpenAI(config);
		let hote: string;
		try {
			hote = new URL(config.baseUrl).host;
		} catch {
			hote = 'rappel-ia';
		}
		return {
			nom: hote,
			modele: config.modele,
			delaiMs: config.timeoutMs + 1000,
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
	const max = maxAppelsDepuisEnv(env as Record<string, string | undefined>);
	return {
		nom: 'nvidia',
		modele: MODELE,
		delaiMs: 61_000,
		fournisseur: fournisseurAssistant(() => {
			const client = ouvrir(event);
			compter(max);
			return client;
		})
	};
}
