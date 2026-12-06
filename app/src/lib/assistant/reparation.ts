import { jetonsNumeriques } from '@brainscan/moteur/rappel/correction.ts';
import type { Enonce, Fait, Recu, Section } from '@brainscan/moteur/types.ts';

// What a repair looks like in words. Pure text work on values the engine already decided:
// nothing here chooses a value.

const lettreOuChiffre = /^[\p{L}\p{N}]$/u;

/** Every place where `valeur` stands alone: "20" is not found inside "2026" or "120". No regex built from the value. */
function positions(texte: string, valeur: string): number[] {
	const trouvees: number[] = [];
	for (let i = texte.indexOf(valeur); i >= 0 && i < texte.length; i = texte.indexOf(valeur, i + 1)) {
		const fin = i + valeur.length;
		// Two code units on each side, then whole code points: a letter outside the BMP is a surrogate pair.
		const avant = [...texte.slice(Math.max(0, i - 2), i)].at(-1) ?? '';
		const apres = [...texte.slice(fin, fin + 2)][0] ?? '';
		if (!lettreOuChiffre.test(avant) && !lettreOuChiffre.test(apres)) trouvees.push(i);
	}
	return trouvees;
}
const seule = (texte: string, valeur: string) => positions(texte, valeur)[0] ?? -1;

export const contient = (texte: string, valeur: string) => seule(texte, valeur) >= 0;

/** The text cut around the first standalone `valeur`, to show it on screen. Not found: everything is "before". */
export function couper(texte: string, valeur: string): [avant: string, trouve: string, apres: string] {
	const i = seule(texte, valeur);
	return i < 0 ? [texte, '', ''] : [texte.slice(0, i), valeur, texte.slice(i + valeur.length)];
}

function remplacerValeur(texte: string, enonce: Enonce, verite: string): string {
	const [avant, trouve, apres] = couper(enonce.citation, enonce.valeur);
	return texte.replace(enonce.citation, () => (trouve ? avant + verite + apres : enonce.citation));
}

/** The fix written ahead for this value if there is one, else the same passage with the stated value swapped for the decided one. */
export function corrigerPassage(section: Section, enonce: Enonce, verite: string): string {
	const prepare = enonce.reformulations?.[verite];
	if (prepare) {
		const [de, a] = prepare;
		if (!section.texte.includes(de)) throw new Error(`Passage introuvable dans ${section.id} : ${de}`);
		return section.texte.replace(de, a);
	}
	return remplacerValeur(section.texte, enonce, verite);
}

/** A value with a digit is a number: it must be written out. A rule in words may also be fixed by deleting the words that granted the old one. */
export const enMots = (valeur: string) => !/\d/.test(valeur);

/**
 * A corrected page is accepted only if it states the decided value (or, for a rule in words, at least drops the old one),
 * no longer holds the quote, and states the old value
 * fewer times than `avant`. Prepared reformulations stop there; other rewrites must also keep the same numeric tokens.
 */
export function correctionValide(texte: string, enonce: Enonce, verite: string, avant = enonce.citation): boolean {
	if (!(contient(texte, verite) || enMots(verite)) || texte.includes(enonce.citation)) return false;
	if (!(positions(texte, enonce.valeur).length < positions(avant, enonce.valeur).length)) return false;
	if (enonce.reformulations?.[verite]) return true;
	const attendu = remplacerValeur(avant, enonce, verite);
	const jetonsAvant = jetonsNumeriques(attendu).sort();
	const jetonsApres = jetonsNumeriques(texte).sort();
	return jetonsAvant.length === jetonsApres.length && jetonsAvant.every((jeton, i) => jeton === jetonsApres[i]);
}

/** The note for the teams that own a fact's pages: choose between the values, or check the one that was flagged. A fixed template. */
export function messageResponsable(fait: Fait, signalee: string | null, sources: Section[]): string {
	const pages = fait.enonces
		.map((e) => `${sources.find((s) => s.id === e.section)?.page ?? e.section} : ${e.valeur} ${fait.unite}`)
		.join(' ; ');
	return signalee === null
		? `« ${fait.sujet} » : vos pages ne disent pas la même chose (${pages}). Tant que personne n'a choisi, l'assistant et les IA branchées refusent de répondre sur ce point. Merci de choisir la valeur en vigueur.`
		: `« ${fait.sujet} » : la réponse « ${signalee} ${fait.unite} » a été signalée comme fausse par une personne qui l'a reçue (${pages}). Merci de la confirmer, ou de corriger la page.`;
}

/** A page and its section, as a link reads; once when they are the same (a pasted page without sub-headings). */
export const nommer = (s: Pick<Section, 'page' | 'titre'>) => (s.titre === s.page ? s.page : `${s.page} · ${s.titre}`);

/** An ISO day as people here write it. Built from the text: a Date object would shift the day in some time zones. */
export const jour = (iso: string) => iso.split('-').reverse().join('/');

/** The note for someone who was given another value. A fixed template: no model writes to people. */
export function messageRappel(recu: Recu, fait: Fait, source: Section): string {
	return (
		`Le ${jour(recu.date)}, vous avez reçu la réponse « ${recu.valeur_donnee} ${fait.unite} » pour « ${fait.sujet} » (via ${recu.via}). ` +
		`La valeur en vigueur est ${fait.verite} ${fait.unite} (source : ${source.page}, ${source.titre}).`
	);
}
