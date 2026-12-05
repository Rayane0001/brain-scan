import { error, json } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { corpsJson } from '#lib/server/vues.ts';
import { router } from '#lib/server/ia.ts';
import type { RequestHandler } from './$types';

// A free question → the identifier of a fact, or null. No value ever comes back from here.
export const POST: RequestHandler = async (event) => {
	const { question, corpus } = await corpsJson(event.request);
	const donnees = cerveau(corpus ?? 'nordia');
	if (!donnees) error(404, 'Cerveau inconnu.');
	if (typeof question !== 'string' || !question.trim() || question.length > 300) {
		error(400, 'Question vide ou trop longue (300 caractères au plus).');
	}
	const fait = await router(ouvrir(event), question, donnees.faits).catch(enPanne);
	return json({ fait });
};
