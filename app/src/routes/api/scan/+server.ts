import { error, json } from '@sveltejs/kit';
import { assembler } from '@brainscan/moteur/assembler.ts';
import { abreger, extraire } from '@brainscan/moteur/extraction.ts';
import { coller } from '@brainscan/moteur/import.ts';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { lecteurIA } from '#lib/server/ia.ts';
import { corpsJson } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// One model call: a longer text would keep the visitor waiting past a minute.
const MAX = 6000;

// Pasted documents → a brain. The model only proposes: every quote that is not word for word in the text is dropped by code.
export const POST: RequestHandler = async (event) => {
	const { texte } = await corpsJson(event.request);
	if (typeof texte !== 'string' || !texte.trim() || texte.length > MAX) error(400, `Texte vide ou trop long (${MAX} caractères au plus).`);
	const sections = coller(texte);
	const lu = await extraire(sections, lecteurIA(ouvrir(event))).catch(enPanne);
	// The reader adds the English term to each subject, for English handbooks: noise on a pasted page.
	const faits = abreger(lu.faits).map((f) => ({ ...f, sujet: f.sujet.replace(/ \([^)]*\)$/, '') }));
	if (!faits.length) error(422, "Aucune règle trouvée dans ce texte : il faut des chiffres ou des consignes (un délai, un plafond, qui décide, où déposer).");
	const vues = [{ id: 'tout', nom: 'Tout le cerveau', domaines: [...new Set(faits.map((f) => f.domaine))], publique: true }];
	return json(assembler(sections, { vues, faits, noeuds: [], liens: [] }));
};
