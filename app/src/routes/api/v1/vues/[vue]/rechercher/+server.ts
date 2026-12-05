import { error, json } from '@sveltejs/kit';
import { chercher, ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// Read-only door for any external AI (chatbot, agent): a question in plain words.
export const GET: RequestHandler = ({ params, url }) => {
	const question = url.searchParams.get('q');
	if (!question) error(400, 'Paramètre q manquant');

	const vue = ouvrirVue(params.vue);
	return json({ vue: vue.id, question, ...chercher(vue, question) });
};
