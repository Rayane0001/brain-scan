import { error, json } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import type { RequestHandler } from './$types';

// Read one fact of a view: its value and source, or the refusal while its pages disagree.
export const GET: RequestHandler = ({ params }) => {
	const vue = donnees.vues.find((v) => v.id === params.vue);
	if (!vue) error(404, `Vue inconnue : ${params.vue}`);

	const fait = donnees.faits.find((f) => f.id === params.fait);
	const domaine = donnees.noeuds.find((n) => n.id === params.fait)?.domaine;
	if (!fait || !domaine || !vue.domaines.includes(domaine)) error(404, `Fait inconnu dans cette vue : ${params.fait}`);

	return json({ vue: vue.id, fait: fait.id, sujet: fait.sujet, reponse: repondre(fait, donnees.sections) });
};
