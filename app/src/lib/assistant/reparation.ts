import type { Enonce, Fait, Recu, Section } from '@brainscan/moteur/types.ts';

// What a repair looks like in words. Pure text work on values the engine already decided:
// nothing here chooses a value.

const echappe = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches `valeur` standing alone: "20" is not found inside "2026" or "120". */
const seule = (valeur: string) => new RegExp(`(?<![\\p{L}\\p{N}])${echappe(valeur)}(?![\\p{L}\\p{N}])`, 'u');

export const contient = (texte: string, valeur: string) => seule(valeur).test(texte);

/** The text cut around the first standalone `valeur`, to show it on screen. Not found: everything is "before". */
export function couper(texte: string, valeur: string): [avant: string, trouve: string, apres: string] {
	const i = texte.search(seule(valeur));
	return i < 0 ? [texte, '', ''] : [texte.slice(0, i), valeur, texte.slice(i + valeur.length)];
}

/** The mechanical fix: the same passage, with the stated value swapped for the decided one. */
export function corrigerPassage(section: Section, enonce: Enonce, verite: string): string {
	return section.texte.replace(enonce.citation, enonce.citation.replace(enonce.valeur, verite));
}

/** A corrected passage, written by code or by a model, is accepted only if it states the decided value and no longer the old one. */
export const correctionValide = (texte: string, enonce: Enonce, verite: string) =>
	contient(texte, verite) && !contient(texte, enonce.valeur);

/** The note for the teams that own a fact's pages: choose between the values, or check the one that was flagged. A fixed template. */
export function messageResponsable(fait: Fait, signalee: string | null, sources: Section[]): string {
	const pages = fait.enonces
		.map((e) => `${sources.find((s) => s.id === e.section)?.page ?? e.section} : ${e.valeur} ${fait.unite}`)
		.join(' ; ');
	return signalee === null
		? `« ${fait.sujet} » : vos pages ne disent pas la même chose (${pages}). Tant que personne n'a choisi, l'assistant et les IA branchées refusent de répondre sur ce point. Merci de choisir la valeur en vigueur.`
		: `« ${fait.sujet} » : la réponse « ${signalee} ${fait.unite} » a été signalée comme fausse par une personne qui l'a reçue (${pages}). Merci de la confirmer, ou de corriger la page.`;
}

/** An ISO day as people here write it. Built from the text: a Date object would shift the day in some time zones. */
export const jour = (iso: string) => iso.split('-').reverse().join('/');

/** The note for someone who was given another value. A fixed template: no model writes to people. */
export function messageRappel(recu: Recu, fait: Fait, source: Section): string {
	return (
		`Le ${jour(recu.date)}, vous avez reçu la réponse « ${recu.valeur_donnee} ${fait.unite} » pour « ${fait.sujet} » (via ${recu.via}). ` +
		`La valeur en vigueur est ${fait.verite} ${fait.unite} (source : ${source.page}, ${source.titre}).`
	);
}
