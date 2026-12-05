import { error, json } from '@sveltejs/kit';
import { API_TOKEN } from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { responsables } from '#lib/responsables.ts';
import { ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// Read one fact of a view: its value and source, or the refusal while its pages disagree.
export const GET: RequestHandler = ({ params, request }) => {
	const vue = ouvrirVue(donnees.vues, params.vue, request.headers.get('authorization'), API_TOKEN);
	const fait = donnees.faits.find((f) => f.id === params.fait);
	const domaine = donnees.noeuds.find((n) => n.id === params.fait)?.domaine;
	if (!fait || !domaine || !vue.domaines.includes(domaine)) error(404, `Fait inconnu dans cette vue : ${params.fait}`);

	return json({
		vue: vue.id,
		fait: fait.id,
		sujet: fait.sujet,
		reponse: repondre(fait, donnees.sections),
		responsables: responsables(fait, donnees)
	});
};
