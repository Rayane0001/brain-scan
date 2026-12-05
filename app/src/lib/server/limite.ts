// Crude rate limit, kept in the memory of one server instance: enough to stop a stuck loop or a
// curious visitor from burning the budget. The real ceiling is the spend limit set on the model account.
const FENETRE_MS = 60_000;
const MAX_PAR_FENETRE = 8;
const appels = new Map<string, number[]>();

export function autoriser(cle: string, maintenant = Date.now()): boolean {
	// Forget addresses whose calls are all older than the window, so the map cannot grow forever.
	for (const [k, ts] of appels) if (maintenant - ts.at(-1)! >= FENETRE_MS) appels.delete(k);
	const recents = (appels.get(cle) ?? []).filter((t) => maintenant - t < FENETRE_MS);
	if (recents.length >= MAX_PAR_FENETRE) {
		appels.set(cle, recents);
		return false;
	}
	appels.set(cle, [...recents, maintenant]);
	return true;
}
