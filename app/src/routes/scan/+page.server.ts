import { error } from '@sveltejs/kit';
import { cerveau as trouver } from '@brainscan/moteur/donnees.ts';
import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';

// The page says on screen whether a model is connected; the key itself never leaves the server.
export const load = ({ url }) => {
	const cerveau = url.searchParams.get('corpus') ?? 'nordia';
	if (!trouver(cerveau)) error(404, `Cerveau inconnu : ${cerveau}`);
	return { ia: iaBranchee() ? MODELE : null, cerveau };
};
