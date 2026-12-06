import type { Fait, Section } from '@brainscan/moteur/types.ts';
import type { Resolution } from '../types.ts';

export type PatchDocument = { section: string; commit: string | null; original: string; propose: string };
export type SegmentDiff = { genre: 'egal' | 'retire' | 'ajoute'; texte: string };

/** Passages are short spans of a page; longer input is refused rather than diffed slowly. */
export const TAILLE_MAX_PASSAGE = 4000;
const jeton = /[\p{L}\p{N}]+(?:[.,][\p{N}]+)*|[^\s\p{L}\p{N}]/gu;
const jetons = (t: string) => [...t.normalize('NFC').matchAll(jeton)];

/** Where `valeur` occurs as whole tokens in `texte`: start index in tokens, for every occurrence. */
function occurrences(texte: string[], valeur: string[]): number[] {
	const trouvees: number[] = [];
	for (let i = 0; i + valeur.length <= texte.length; i++) {
		if (valeur.every((v, j) => texte[i + j] === v)) trouvees.push(i);
	}
	return trouvees;
}

function enonceAncien(fait: Fait, section: string, resolution: Resolution) {
	if (fait.id !== resolution.fait) throw new Error('La décision ne porte pas sur ce fait.');
	return fait.enonces.find((e) => e.section === section && e.valeur !== resolution.valeur);
}

/**
 * Accepts only the old→decided value swap. Every other token (numbers, conditions, words, punctuation)
 * must be identical in order; whitespace may differ (unit spacing). The budget for unrelated changes is zero.
 */
export function validerPatch(
	p: PatchDocument, sections: Section[], resolution: Resolution, fait: Fait
): { ok: true; patch: PatchDocument } | { ok: false; raisons: string[] } {
	const refus = (...raisons: string[]) => ({ ok: false as const, raisons });
	if (!p || typeof p !== 'object' || typeof p.section !== 'string' || typeof p.original !== 'string' ||
		typeof p.propose !== 'string' || (p.commit !== null && typeof p.commit !== 'string') || Object.keys(p).length !== 4) {
		return refus('Le correctif doit contenir exactement section, commit, original et propose.');
	}
	if (!p.original.trim() || p.original.length > TAILLE_MAX_PASSAGE || p.propose.length > TAILLE_MAX_PASSAGE) {
		return refus('Passage vide ou trop long.');
	}
	const section = sections.find((s) => s.id === p.section);
	if (!section) return refus('Section inconnue.');
	if (p.commit !== section.commit) return refus('La version de la page a changé depuis la décision.');
	const ancien = enonceAncien(fait, section.id, resolution);
	if (!ancien) return refus('Cette page n’énonce aucune autre valeur que la valeur décidée.');
	if (p.original !== ancien.citation || !section.texte.includes(ancien.citation)) {
		return refus('Le passage d’origine doit correspondre exactement à la citation du fait.');
	}
	if (!/[\r\n]/.test(p.original) && /[\r\n]/.test(p.propose)) {
		return refus('Le correctif ne peut pas ajouter de ligne au passage.');
	}

	const avant = jetons(p.original).map((m) => m[0]);
	const apres = jetons(p.propose).map((m) => m[0]);
	const vieux = jetons(ancien.valeur).map((m) => m[0]);
	const neuf = jetons(resolution.valeur).map((m) => m[0]);
	const places = occurrences(avant, vieux);
	if (places.length === 0) return refus('Le passage ne contient pas l’ancienne valeur.');
	if (places.length > 1) return refus('L’ancienne valeur apparaît plusieurs fois : réduire le passage.');
	const [i] = places;
	const attendu = [...avant.slice(0, i), ...neuf, ...avant.slice(i + vieux.length)];
	if (attendu.length !== apres.length || attendu.some((t, k) => t !== apres[k])) {
		return refus('Le correctif change autre chose que la valeur : nombres, conditions et termes voisins doivent rester identiques.');
	}
	return { ok: true, patch: { section: p.section, commit: p.commit, original: p.original, propose: p.propose } };
}

/** Deterministic swap inside the cited passage, keeping its exact spacing and unit. */
export function patchSecours(section: Section, resolution: Resolution, fait: Fait): { patch: PatchDocument } | { refus: string } {
	const ancien = enonceAncien(fait, section.id, resolution);
	if (!ancien) return { refus: 'Cette page n’énonce aucune autre valeur que la valeur décidée.' };
	if (!section.texte.includes(ancien.citation)) return { refus: 'La citation ne figure plus dans la page.' };
	const passage = jetons(ancien.citation);
	const vieux = jetons(ancien.valeur).map((m) => m[0]);
	const places = occurrences(passage.map((m) => m[0]), vieux);
	if (places.length !== 1) return { refus: 'L’ancienne valeur n’apparaît pas une seule fois dans la citation.' };
	const debut = passage[places[0]].index!;
	const dernier = passage[places[0] + vieux.length - 1];
	const fin = dernier.index! + dernier[0].length;
	const propose = ancien.citation.slice(0, debut) + resolution.valeur + ancien.citation.slice(fin);
	return { patch: { section: section.id, commit: section.commit, original: ancien.citation, propose } };
}

const decouper = (t: string) => t.match(/\s+|[\p{L}\p{N}]+(?:[.,][\p{N}]+)*|[^\s\p{L}\p{N}]/gu) ?? [];
/** Above this many LCS cells the middle is shown as one removal and one addition. */
const CELLULES_MAX = 250_000;

/** Word-level diff (LCS) after trimming the common prefix and suffix, which is all a local edit leaves. */
export function diffMots(a: string, b: string): SegmentDiff[] {
	if (a.length > TAILLE_MAX_PASSAGE || b.length > TAILLE_MAX_PASSAGE) throw new Error('Texte trop long pour un diff.');
	const x = decouper(a), y = decouper(b);
	let debut = 0;
	while (debut < x.length && debut < y.length && x[debut] === y[debut]) debut++;
	let fin = 0;
	while (fin < x.length - debut && fin < y.length - debut && x[x.length - 1 - fin] === y[y.length - 1 - fin]) fin++;
	const mx = x.slice(debut, x.length - fin), my = y.slice(debut, y.length - fin);

	const segments: SegmentDiff[] = [];
	const pousser = (genre: SegmentDiff['genre'], texte: string) => {
		if (!texte) return;
		const dernier = segments.at(-1);
		if (dernier?.genre === genre) dernier.texte += texte;
		else segments.push({ genre, texte });
	};
	pousser('egal', x.slice(0, debut).join(''));
	if ((mx.length + 1) * (my.length + 1) > CELLULES_MAX) {
		pousser('retire', mx.join(''));
		pousser('ajoute', my.join(''));
	} else {
		const l = Array.from({ length: mx.length + 1 }, () => new Uint32Array(my.length + 1));
		for (let i = mx.length - 1; i >= 0; i--) {
			for (let j = my.length - 1; j >= 0; j--) l[i][j] = mx[i] === my[j] ? l[i + 1][j + 1] + 1 : Math.max(l[i + 1][j], l[i][j + 1]);
		}
		let i = 0, j = 0;
		while (i < mx.length || j < my.length) {
			if (i < mx.length && j < my.length && mx[i] === my[j]) { pousser('egal', mx[i]); i++; j++; }
			else if (i < mx.length && (j === my.length || l[i + 1][j] >= l[i][j + 1])) pousser('retire', mx[i++]);
			else pousser('ajoute', my[j++]);
		}
	}
	pousser('egal', x.slice(x.length - fin).join(''));
	return segments;
}

/** Unified diff of the passage, anchored at its line in the page. */
export function diffUnifie(p: PatchDocument, section: Section): string {
	const index = section.texte.indexOf(p.original);
	if (section.id !== p.section || index < 0) throw new Error('Le passage ne figure pas dans cette section.');
	const ligne = section.texte.slice(0, index).split('\n').length;
	const avant = p.original.split('\n'), apres = p.propose.split('\n');
	return [
		`--- ${section.page} · ${section.titre} @ ${p.commit ?? 'version inconnue'}`,
		`+++ ${section.page} · ${section.titre} (proposition)`,
		`@@ -${ligne},${avant.length} +${ligne},${apres.length} @@`,
		...avant.map((l) => `-${l}`),
		...apres.map((l) => `+${l}`)
	].join('\n');
}
