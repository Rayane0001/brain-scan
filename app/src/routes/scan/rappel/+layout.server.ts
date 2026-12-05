import { error } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import { laboOuvert } from './labo.server.ts';
import type { LayoutServerLoad } from './$types';

// The shell only needs to know which corpus it shows and whether the advanced mode exists here.
export const load: LayoutServerLoad = ({ url }) => {
	const id = url.searchParams.get('corpus') ?? 'nordia';
	const donnees = cerveau(id);
	if (!donnees) error(404, `Cerveau inconnu : ${id}`);
	return { avance: laboOuvert(), corpus: { id, nom: donnees.source?.nom ?? `${id} (corpus fictif)` } };
};
