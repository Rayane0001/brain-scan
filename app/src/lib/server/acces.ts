import { error, type RequestEvent } from '@sveltejs/kit';
import { ANTHROPIC_API_KEY } from '$app/env/private';
import { creerClient, PanneIA } from './ia.ts';
import { autoriser } from './limite.ts';

export const iaBranchee = () => Boolean(ANTHROPIC_API_KEY);

/** A model client for this request, or a plain refusal the screen can show. */
export function ouvrir(event: RequestEvent) {
	if (!ANTHROPIC_API_KEY) error(503, "L'IA n'est pas branchée sur ce serveur.");
	if (!autoriser(event.getClientAddress())) error(429, 'Trop de demandes en une minute. Réessayez dans un instant.');
	return creerClient(ANTHROPIC_API_KEY);
}

export function enPanne(erreur: unknown): never {
	if (erreur instanceof PanneIA) error(erreur.statut, erreur.message);
	throw erreur;
}
