import { error, json } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { RequestHandler } from './$types';

// Read-only door for any external AI (chatbot, agent). It serves the published brain, not a
// visitor's session, and does not record a receipt yet: both need shared storage.
export const GET: RequestHandler = ({ params, url }) => {
	const question = url.searchParams.get('q');
	if (!question) error(400, 'Paramètre q manquant');

	const vue = donnees.vues.find((v) => v.id === params.vue);
	if (!vue) error(404, `Vue inconnue : ${params.vue}`);

	const { faits, chemin } = rechercher(question, donnees, vue);
	const fait = donnees.faits.find((f) => f.id === faits[0]);
	return json({
		vue: vue.id,
		question,
		fait: fait?.id ?? null,
		reponse: fait ? repondre(fait, donnees.sections) : null,
		chemin
	});
};
