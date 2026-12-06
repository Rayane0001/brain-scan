import { l } from '#lib/traduire.ts';
import { getContext, setContext } from 'svelte';

// The shell's context bar is fed by whichever view is on screen: session data or a synthetic simulation.

export type Genre = 'session' | 'simulation';
export type Bandeau = { genre: Genre; source: string; incident: string | null; version: number | null };
export const GENRES: Record<Genre, string> = { session: 'Données de la session', simulation: 'Simulation synthétique' };

const CLE = Symbol('bandeau-rappel');
type Porteur = { actuel: Bandeau | null };

export function creerBandeau(): Porteur {
	const porteur = $state<Porteur>({ actuel: null });
	setContext(CLE, porteur);
	return porteur;
}

/** Called by a view or a layout: the bar shows what it reads, and forgets it when the view goes. */
export function annoncer(lire: () => Bandeau) {
	const porteur = getContext<Porteur | undefined>(CLE);
	if (!porteur) throw new Error('annoncer() hors du centre Rappel');
	$effect.pre(() => {
		porteur.actuel = lire();
		return () => { porteur.actuel = null; };
	});
}

/** The params that carry the user's place across views: corpus, optional vue, and incident. */
export const PARAMS_GARDES = ['corpus', 'vue', 'incident'] as const;

export function lien(chemin: string, url: { searchParams: { get(nom: string): string | null } }, ajout: Record<string, string | null> = {}): string {
	const params = new URLSearchParams();
	for (const p of PARAMS_GARDES) {
		const v = url.searchParams.get(p);
		if (v) params.set(p, v);
	}
	for (const [k, v] of Object.entries(ajout)) {
		if (v === null) params.delete(k);
		else params.set(k, v);
	}
	const q = params.toString();
	return l(q ? `${chemin}?${q}` : chemin);
}
