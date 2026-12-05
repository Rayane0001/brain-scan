// Crude rate limit, kept in the memory of one server instance: enough to stop a stuck loop or a
// curious visitor from burning the budget. The real ceiling is the spend limit set on the model account.
const FENETRE_MS = 60_000;
const MAX_PAR_FENETRE = 8;
const appels = new Map<string, number[]>();

export function autoriser(cle: string, maintenant = Date.now(), max = MAX_PAR_FENETRE): boolean {
	const recents = (appels.get(cle) ?? []).filter((t) => maintenant - t < FENETRE_MS);
	if (recents.length >= max) {
		appels.set(cle, recents);
		return false;
	}
	appels.set(cle, [...recents, maintenant]);
	return true;
}
