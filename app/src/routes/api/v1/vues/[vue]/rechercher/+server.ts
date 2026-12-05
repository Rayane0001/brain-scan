import { json } from '@sveltejs/kit';
import { API_TOKEN } from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import { responsables } from '#lib/responsables.ts';
import { laQuestion, ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// Read-only door for any external AI (chatbot, agent). It serves the published brain, not a
// visitor's session, and does not record a receipt yet: both need shared storage.
export const GET: RequestHandler = ({ params, url, request }) => {
	const vue = ouvrirVue(donnees.vues, params.vue, request.headers.get('authorization'), API_TOKEN);
	const question = laQuestion(url);
	const { faits, chemin } = rechercher(question, donnees, vue);
	const fait = donnees.faits.find((f) => f.id === faits[0]);
	return json({
		vue: vue.id,
		question,
		fait: fait?.id ?? null,
		reponse: fait ? repondre(fait, donnees.sections) : null,
		// The teams owning the pages of this fact: who to turn to when the answer is a refusal.
		responsables: fait ? responsables(fait, donnees) : [],
		chemin
	});
};
