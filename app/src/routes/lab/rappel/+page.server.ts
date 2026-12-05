import { error } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { enConflit } from '@brainscan/moteur/moteur.ts';
import { corpusRappel, domainesPublics } from '#lib/server/rappel/corpus.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ setHeaders }) => {
	const corpus = corpusRappel(donnees, domainesPublics(donnees));
	if (!donnees.fictif || !corpus.faits.some(enConflit)) error(404, 'Lab indisponible pour ce corpus.');
	setHeaders({ 'cache-control': 'no-store' });
	return { corpus };
};
