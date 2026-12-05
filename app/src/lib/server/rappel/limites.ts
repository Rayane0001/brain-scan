// State lives in one isolate's memory. On Cloudflare each isolate has its own counters, so these
// limits bound one isolate, not the whole deployment: they are a brake, not a global spend guarantee.

export type Limiteur = { autoriser(client: string): { ok: true } | { ok: false; raison: string } };

export function creerLimiteur(options: {
	parClient: number;
	fenetreMs: number;
	maxAppels: number;
	maintenant?: () => number;
}): Limiteur {
	const { parClient, fenetreMs, maxAppels, maintenant = Date.now } = options;
	const appels = new Map<string, number[]>();
	let total = 0;
	return {
		autoriser(client) {
			const t = maintenant();
			if (appels.size > 1000) {
				for (const [c, liste] of appels) if (liste.at(-1)! <= t - fenetreMs) appels.delete(c);
			}
			const recents = (appels.get(client) ?? []).filter((d) => d > t - fenetreMs);
			if (recents.length >= parClient) {
				appels.set(client, recents);
				return { ok: false, raison: 'Trop de demandes, réessayez dans une minute.' };
			}
			if (total >= maxAppels) return { ok: false, raison: 'Plafond d’appels IA atteint pour cette instance.' };
			total++;
			appels.set(client, [...recents, t]);
			return { ok: true };
		}
	};
}
