import { error, json } from '@sveltejs/kit';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import { correctionValide } from '#lib/assistant/reparation.ts';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { corpsJson } from '#lib/server/vues.ts';
import { rediger } from '#lib/server/ia.ts';
import type { RequestHandler } from './$types';

// The model rewords a passage that still states an old value. Its text is shown only if it passes the check.
export const POST: RequestHandler = async (event) => {
	const { fait: faitId, section: sectionId, verite, corpus } = await corpsJson(event.request);
	const donnees = cerveau(corpus ?? 'nordia');
	if (!donnees) error(404, 'Cerveau inconnu.');
	const fait = donnees.faits.find((f) => f.id === faitId);
	const enonce = fait?.enonces.find((e) => e.section === sectionId);
	const section = donnees.sections.find((s) => s.id === sectionId);
	if (!fait || !enonce || !section) error(404, 'Fait ou page inconnus.');
	if (typeof verite !== 'string' || enonce.valeur === verite || !fait.enonces.some((e) => e.valeur === verite)) {
		error(400, "La valeur décidée doit être énoncée par une autre page du même fait.");
	}

	const texte = await rediger(ouvrir(event), {
		texte: section.texte,
		ancienne: enonce.valeur,
		nouvelle: verite,
		unite: fait.unite
	}).catch(enPanne);
	if (!correctionValide(texte, enonce, verite, section.texte)) {
		error(422, "Texte de l'IA rejeté : la valeur décidée est absente, l’ancienne est présente ou un autre nombre a changé.");
	}
	return json({ texte });
};
