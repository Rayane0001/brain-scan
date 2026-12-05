import { error, json } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { creerRecu, LIMITES_RECU } from '@brainscan/moteur/rappel/index.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { RequestHandler } from './$types';

// The published brain returns a receipt for an answered value. The server does not store it.
export const GET: RequestHandler = ({ params, url }) => {
	const question = url.searchParams.get('q');
	if (!question?.trim()) error(400, 'Paramètre q manquant');
	const via = url.searchParams.get('via');
	if (question.length > LIMITES_RECU.question) error(400, `Paramètre q limité à ${LIMITES_RECU.question} caractères.`);
	if (via && via.length > LIMITES_RECU.via) error(400, `Paramètre via limité à ${LIMITES_RECU.via} caractères.`);

	const vue = donnees.vues.find((v) => v.id === params.vue);
	if (!vue) error(404, `Vue inconnue : ${params.vue}`);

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
		chemin
	}, { headers: { 'cache-control': 'no-store' } });
};
