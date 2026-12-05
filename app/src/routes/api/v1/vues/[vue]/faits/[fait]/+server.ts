import { error, json } from '@sveltejs/kit';
import { lireFait, ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// Read one fact of a view: its value and source, or the refusal while its pages disagree.
export const GET: RequestHandler = ({ params }) => {
	const vue = ouvrirVue(params.vue);
	const lu = lireFait(vue, params.fait);
	if (!lu) error(404, `Fait inconnu dans cette vue : ${params.fait}`);
	return json({ vue: vue.id, ...lu });
};
