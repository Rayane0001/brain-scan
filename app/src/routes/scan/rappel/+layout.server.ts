import { error } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import type { LayoutServerLoad } from './$types';

// The shell only needs to know which corpus it shows and whether the advanced mode exists here.
export const load: LayoutServerLoad = async ({ parent }) => {
	const { cerveau: id } = await parent();
	const donnees = cerveau(id);
	if (!donnees) error(404, `Cerveau inconnu : ${id}`);
	return { corpus: { id, nom: donnees.source?.nom ?? `${id[0].toUpperCase()}${id.slice(1)} (corpus fictif)` } };
};
