import { error } from '@sveltejs/kit';
import { cerveau as trouver } from '@brainscan/moteur/donnees.ts';
import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';
import { avanceAutorise } from '#lib/server/rappel/garde.ts';
import type { LayoutServerLoad } from './$types';

// Which corpus, whether a model is connected (its name only: the key never leaves the server),
// and whether the advanced Rappel views may open. Every page under /scan shares them.
export const load: LayoutServerLoad = ({ url }) => {
	const cerveau = url.searchParams.get('corpus') ?? 'nordia';
	if (!trouver(cerveau)) error(404, `Cerveau inconnu : ${cerveau}`);
	return { ia: iaBranchee() ? MODELE : null, cerveau, laboAutorise: avanceAutorise() };
};
