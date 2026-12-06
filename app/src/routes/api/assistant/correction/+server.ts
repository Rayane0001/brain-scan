import { error, json } from '@sveltejs/kit';
import { correctionValide } from '#lib/assistant/reparation.ts';
import { enPanne, ouvrir } from '#lib/server/acces.ts';
import { corpsJson, donneesDe } from '#lib/server/vues.ts';
import { rediger } from '#lib/server/ia.ts';
import type { RequestHandler } from './$types';

// The model rewords a passage that still states an old value. Its text is shown only if it passes the check.
export const POST: RequestHandler = async (event) => {
	const corps = await corpsJson(event.request);
	const { fait: faitId, section: sectionId, verite } = corps;
	const donnees = donneesDe(corps);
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
		unite: fait.unite,
		sujet: fait.sujet,
		// What the decided value means, in the words of a page that states it: a rule in words is not a number to swap.
		reference: fait.enonces.find((e) => e.valeur === verite)!.citation
	}).catch(enPanne);
	if (!correctionValide(texte, enonce, verite, section.texte)) {
		error(422, "Texte de l'IA rejeté : la valeur décidée est absente, l’ancienne est présente ou un autre nombre a changé.");
	}
	return json({ texte });
};
