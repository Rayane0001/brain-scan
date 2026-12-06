import type { Extraction } from './assembler.ts';
import { verifier } from './moteur.ts';
import type { Section } from './types.ts';

/** One statement a reader (a model, an agent) found in a section. Code checks it before anything uses it. */
export type Releve = {
	section: string;
	/** Same key for the same fact everywhere; it carries the scope when the value only holds for one. */
	cle: string;
	sujet: string;
	unite: string;
	valeur: string;
	citation: string;
	domaine: string;
};

/** The reader: given sections and the keys already in use, the statements it finds. */
export type Lecteur = (sections: Section[], cles: { cle: string; sujet: string }[]) => Promise<Releve[]>;

/** Sections cut into batches of at most `max` characters of text; a longer section goes alone. */
export function lots(sections: Section[], max = 24_000): Section[][] {
	const resultat: Section[][] = [];
	let lot: Section[] = [];
	let taille = 0;
	for (const s of sections) {
		if (lot.length && taille + s.texte.length > max) {
			resultat.push(lot);
			lot = [];
			taille = 0;
		}
		lot.push(s);
		taille += s.texte.length;
	}
	if (lot.length) resultat.push(lot);
	return resultat;
}

const ident = (cle: string) => `F-${cle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** Given every key read, the groups that name the same rule (each group as keys; the first one stays). */
export type Unifieur = (cles: { cle: string; sujet: string; unite: string }[]) => Promise<string[][]>;

/**
 * Read every batch, keep only the statements whose quote is word for word in a section the reader was given,
 * and group them by key: a key with two values is a contradiction. `refuses` says what was dropped and why.
 * Without `unifier`, batches are read one after the other and each gets the keys already in use.
 * With it, they are read at once (the wait is the longest batch, not the sum), then it gives one key to the keys of one rule.
 */
export async function extraire(sections: Section[], lire: Lecteur, max?: number, unifier?: Unifieur) {
	const parId = new Map(sections.map((s) => [s.id, s]));
	const cles = new Map<string, string>();
	const gardes: Releve[] = [];
	const refuses: string[] = [];
	const garder = (lot: Section[], releves: Releve[]) => {
		const permis = new Set(lot.map((s) => s.id));
		for (const r of releves) {
			const s = permis.has(r.section) ? parId.get(r.section) : undefined;
			if (!s) refuses.push(`${r.cle} : section ${r.section} hors du lot`);
			else if (!verifier(r, s)) refuses.push(`${r.cle} : « ${r.citation} » absent de ${r.section} ou sans « ${r.valeur} »`);
			else {
				if (!cles.has(r.cle)) cles.set(r.cle, r.sujet);
				gardes.push(r);
			}
		}
	};
	const tous = lots(sections, max);
	// One batch names its rules consistently by itself: no second call.
	if (!unifier || tous.length < 2) for (const lot of tous) garder(lot, await lire(lot, [...cles].map(([cle, sujet]) => ({ cle, sujet }))));
	else {
		const lus = await Promise.all(tous.map((lot) => lire(lot, [])));
		const distinctes = [...new Map(lus.flat().map((r) => [r.cle, { cle: r.cle, sujet: r.sujet, unite: r.unite }])).values()];
		const nom = new Map<string, string>();
		if (distinctes.length > 1)
			for (const [premiere, ...autres] of await unifier(distinctes))
				for (const c of autres) if (c !== premiere && !nom.has(c)) nom.set(c, nom.get(premiere) ?? premiere);
		tous.forEach((lot, i) => garder(lot, lus[i].map((r) => ({ ...r, cle: nom.get(r.cle) ?? r.cle }))));
	}
	const faits: Extraction['faits'] = [...cles].map(([cle, sujet]) => {
		const siens = gardes.filter((r) => r.cle === cle);
		// One statement per section: a section repeating itself is not a second source.
		const enonces = siens
			.filter((r, i) => siens.findIndex((x) => x.section === r.section) === i)
			.map(({ section, valeur, citation }) => ({ section, valeur, citation }));
		return { id: ident(cle), sujet, unite: siens[0].unite, domaine: siens[0].domaine, enonces };
	});
	return { faits, refuses };
}

/**
 * Values written in words: « page d'équipe du site » and « page d'équipe » are one value, the shortest.
 * Whole words only, so 150 never becomes 15. A value left longer than four words is a sentence, not a value: dropped.
 * A value that already carries words (« 2 jours ») is shown without its unit.
 */
export const abreger = (faits: Extraction['faits']): Extraction['faits'] =>
	faits
		.map((f) => ({
			...f,
			unite: f.enonces.every((e) => /^[\d.,\s]+$/.test(e.valeur)) ? f.unite : '',
			enonces: f.enonces
				.map((e) => ({ ...e, valeur: f.enonces.map((x) => x.valeur).filter((v) => ` ${e.valeur} `.includes(` ${v} `)).sort((a, b) => a.length - b.length)[0] }))
				.filter((e) => e.valeur.split(/\s+/).length <= 4)
		}))
		.filter((f) => f.enonces.length);
