import { jetonsNumeriques } from '@brainscan/moteur/rappel/correction.ts';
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

function remplacerValeur(texte: string, enonce: Enonce, verite: string): string {
	return texte.replace(enonce.citation, () => enonce.citation.replace(seule(enonce.valeur), () => verite));
}

/** The mechanical fix: the same passage, with the stated value swapped for the decided one. */
export function corrigerPassage(section: Section, enonce: Enonce, verite: string): string {
	return remplacerValeur(section.texte, enonce, verite);
}

export function correctionValide(texte: string, enonce: Enonce, verite: string, original = enonce.citation): boolean {
	if (!contient(texte, verite) || contient(texte, enonce.valeur)) return false;
	const attendu = remplacerValeur(original, enonce, verite);
	const avant = jetonsNumeriques(attendu).sort();
	const apres = jetonsNumeriques(texte).sort();
	return avant.length === apres.length && avant.every((jeton, i) => jeton === apres[i]);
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
