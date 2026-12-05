import { error } from '@sveltejs/kit';
import { dev } from '$app/env';
import * as env from '$app/env/private';

/**
 * Advanced (developer) features: injected model outputs, labs. Off in production unless RAPPEL_LABO=1.
 * SvelteKit exposes only variables declared in env.ts: until RAPPEL_LABO is declared there, this stays closed.
 */
export const avanceAutorise = () => dev || (env as Record<string, unknown>).RAPPEL_LABO === '1';

export function exigerAvance(): void {
	if (!avanceAutorise()) error(403, 'Sortie injectée réservée au mode avancé.');
}
