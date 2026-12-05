import { error, json } from '@sveltejs/kit';
import { API_TOKEN } from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { creerRecu, LIMITES_RECU } from '@brainscan/moteur/rappel/index.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import { responsables } from '#lib/responsables.ts';
import { laQuestion, ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// The published brain returns a receipt for an answered value. The server does not store it.
export const GET: RequestHandler = ({ params, url, request }) => {
	const vue = ouvrirVue(donnees.vues, params.vue, request.headers.get('authorization'), API_TOKEN);
	const question = laQuestion(url);
	const via = url.searchParams.get('via');
	if (via && via.length > LIMITES_RECU.via) error(400, `Paramètre via limité à ${LIMITES_RECU.via} caractères.`);

	const { faits, chemin } = rechercher(question, donnees, vue);
	const fait = donnees.faits.find((f) => f.id === faits[0]);
	const reponse = fait ? repondre(fait, donnees.sections) : null;
	const trace = fait && reponse ? creerRecu({
		question, fait, reponse, destinataire: 'client-externe',
		via: via?.trim() || 'IA externe',
		date: new Date().toISOString(), origine: 'session'
	}, [], donnees.sections) : null;
	const recu = trace ? { ...trace, id: `${trace.id}-${crypto.randomUUID()}` } : null;
	return json({
		vue: vue.id,
		question,
		fait: fait?.id ?? null,
		reponse,
		recu,
		// The teams owning the pages of this fact: who to turn to when the answer is a refusal.
		responsables: fait ? responsables(fait, donnees) : [],
		chemin
	}, { headers: { 'cache-control': 'no-store' } });
};
