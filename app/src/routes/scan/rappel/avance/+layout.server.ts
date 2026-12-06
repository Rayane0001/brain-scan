import { error } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import { enConflit } from '@brainscan/moteur/moteur.ts';
import { corpusRappel, domainesPublics } from '#lib/server/rappel/corpus.ts';
import type { LayoutServerLoad } from './$types';

// Developer-only: outside dev (or RAPPEL_LABO=1) the whole advanced mode does not exist.
export const load: LayoutServerLoad = async ({ parent, setHeaders }) => {
	const { cerveau: id, laboAutorise } = await parent();
	if (!laboAutorise) error(404, 'Introuvable');
	const donnees = cerveau(id);
	if (!donnees) error(404, 'Cerveau inconnu');
	const corpus = corpusRappel(donnees, domainesPublics(donnees));
	if (!corpus.faits.some(enConflit)) error(404, 'Aucun conflit public dans ce corpus.');
	setHeaders({ 'cache-control': 'no-store' });
	return { corpusLab: corpus };
};
