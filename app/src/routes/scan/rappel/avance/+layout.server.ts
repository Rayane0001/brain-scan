import { error } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import { enConflit } from '@brainscan/moteur/moteur.ts';
import { corpusRappel, domainesPublics } from '#lib/server/rappel/corpus.ts';
import { laboOuvert } from '../labo.server.ts';
import type { LayoutServerLoad } from './$types';

// Developer-only: outside dev (or RAPPEL_LABO=1) the whole advanced mode does not exist.
export const load: LayoutServerLoad = ({ url, setHeaders }) => {
	if (!laboOuvert()) error(404, 'Introuvable');
	const donnees = cerveau(url.searchParams.get('corpus') ?? 'nordia');
	if (!donnees) error(404, 'Cerveau inconnu');
	const corpus = corpusRappel(donnees, domainesPublics(donnees));
	if (!corpus.faits.some(enConflit)) error(404, 'Aucun conflit public dans ce corpus.');
	setHeaders({ 'cache-control': 'no-store' });
	return { corpusLab: corpus };
};
