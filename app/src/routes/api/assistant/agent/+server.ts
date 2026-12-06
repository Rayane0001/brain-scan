import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { agir } from '#lib/server/ia.ts';
import { corpsJson, donneesDe } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// The visitor's brain lives in their browser: it comes with the request, checked here, and never stored.
const id = z.string().max(100);
// A rule in words is longer than a number: as long as a value the paste page accepts.
const valeur = z.string().max(300);
const etat = z.object({
	noeuds: z
		.array(z.object({ id, type: z.enum(['fait', 'section', 'equipe', 'outil', 'processus', 'role', 'marche', 'produit']), libelle: z.string().max(300), domaine: z.string().max(50), x: z.number(), y: z.number(), z: z.number() }))
		.max(20_000),
	liens: z.array(z.object({ source: id, cible: id, type: z.enum(['enonce', 'depend', 'appartient']), valide: z.boolean(), raison: z.string().max(300).optional() })).max(60_000),
	faits: z
		.array(
			z.object({
				id,
				sujet: z.string().max(300),
				unite: z.string().max(50),
				enonces: z.array(z.object({ section: id, valeur, citation: z.string().max(2000) })).max(50),
				verite: valeur.nullable(),
				tranche_par: z.string().max(100).nullable()
			})
		)
		.max(5_000)
});

// A request in plain words → proposals a human applies one by one. The answer changes nothing by itself.
export const POST: RequestHandler = async (event) => {
	const corps = await corpsJson(event.request);
	const donnees = donneesDe(corps);
	const { consigne } = corps;
	if (typeof consigne !== 'string' || !consigne.trim() || consigne.length > 500) error(400, 'Demande vide ou trop longue (500 caractères au plus).');
	const lu = etat.safeParse(corps.etat);
	if (!lu.success) error(400, `État du cerveau illisible : ${lu.error.issues[0].path.join('.')}`);
	const reponse = await agir(ouvrir(event), consigne, { ...lu.data, sections: donnees.sections }).catch(enPanne);
	return Response.json(reponse);
};
