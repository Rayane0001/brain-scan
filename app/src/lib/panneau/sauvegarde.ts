import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import type { Instantane } from './session.svelte.ts';

export const CLE = 'brainscan:session';

/** Which brain a save belongs to: a save made on another corpus must not be applied to this one. */
export const empreinte = (d: DonneesCerveau) => `${d.sections.length}:${d.faits.map((f) => f.id).join(',')}`;

export const ecrire = (i: Instantane, d: DonneesCerveau) => JSON.stringify({ cerveau: empreinte(d), ...i });

/** Read a save (browser storage or an exported file). Throws with a sentence the screen can show. */
export function lire(texte: string, d: DonneesCerveau): Instantane {
	let s;
	try {
		s = JSON.parse(texte);
	} catch {
		throw new Error('Ce fichier n’est pas une sauvegarde Brain Scan.');
	}
	if (s?.cerveau !== empreinte(d)) throw new Error('Cette sauvegarde vient d’un autre cerveau.');
	const listes = ['faits', 'recus', 'noeuds', 'liens', 'journal'].every((k) => Array.isArray(s[k]));
	if (!listes || !Array.isArray(s.approuve?.pages) || !Array.isArray(s.approuve?.personnes) || typeof s.redigees !== 'object')
		throw new Error('Sauvegarde incomplète.');
	const { faits, recus, noeuds, liens, approuve, redigees, journal } = s;
	return { faits, recus, noeuds, liens, approuve, redigees, journal };
}
