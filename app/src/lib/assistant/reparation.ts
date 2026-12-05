import type { Enonce, Fait, Recu, Section } from '@brainscan/moteur/types.ts';

// What a repair looks like in words. Pure text work on values the engine already decided:
// nothing here chooses a value.

const echappe = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when `valeur` stands alone in the text: "20" is not found inside "2026" or "120". */
export const contient = (texte: string, valeur: string) =>
	new RegExp(`(?<![\\p{L}\\p{N}])${echappe(valeur)}(?![\\p{L}\\p{N}])`, 'u').test(texte);

/** The mechanical fix: the same passage, with the stated value swapped for the decided one. */
export function corrigerPassage(section: Section, enonce: Enonce, verite: string): string {
	return section.texte.replace(enonce.citation, enonce.citation.replace(enonce.valeur, verite));
}

/** A corrected passage, written by code or by a model, is accepted only if it states the decided value and no longer the old one. */
export const correctionValide = (texte: string, enonce: Enonce, verite: string) =>
	contient(texte, verite) && !contient(texte, enonce.valeur);

/** The note for someone who was given another value. A fixed template: no model writes to people. */
export function messageRappel(recu: Recu, fait: Fait, source: Section): string {
	// Built from the text of the ISO date: a Date object would shift the day in some time zones.
	const jour = recu.date.split('-').reverse().join('/');
	return (
		`Le ${jour}, vous avez reçu la réponse « ${recu.valeur_donnee} ${fait.unite} » pour « ${fait.sujet} » (via ${recu.via}). ` +
		`La valeur en vigueur est ${fait.verite} ${fait.unite} (source : ${source.page}, ${source.titre}).`
	);
}
