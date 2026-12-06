import { error, json } from '@sveltejs/kit';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { corpsJson, donneesDe } from '#lib/server/vues.ts';
import { router } from '#lib/server/ia.ts';
import type { RequestHandler } from './$types';

// A free question → the identifier of a fact, or null, and the tokens spent. No value ever comes back from here.
export const POST: RequestHandler = async (event) => {
	const corps = await corpsJson(event.request);
	const { question } = corps;
	const donnees = donneesDe(corps);
	if (typeof question !== 'string' || !question.trim() || question.length > 300) {
		error(400, 'Question vide ou trop longue (300 caractères au plus).');
	}
	return json(await router(ouvrir(event), question, donnees.faits, donnees.sections).catch(enPanne));
};
