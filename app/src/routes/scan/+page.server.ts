import { error } from '@sveltejs/kit';
import { cerveau as trouver } from '@brainscan/moteur/donnees.ts';
import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';
import type { PageServerLoad } from './$types';

// The page says on screen whether a model is connected; the key itself never leaves the server.
// The welcome is shown until the visitor has seen it once: the server knows, so a reload renders the right page at once.
export const load: PageServerLoad = ({ url, cookies }) => {
	const cerveau = url.searchParams.get('corpus') ?? 'nordia';
	if (!trouver(cerveau)) error(404, `Cerveau inconnu : ${cerveau}`);
	return { ia: iaBranchee() ? MODELE : null, cerveau, accueil: !cookies.get('brainscan-accueil-vu') };
};
