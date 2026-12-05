import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import type { Instantane } from './session.svelte.ts';

/** Which brain a save belongs to: a save made on another corpus must not be applied to this one. */
export const empreinte = (d: DonneesCerveau) => `${d.sections.length}:${d.faits.map((f) => f.id).join(',')}`;

/** Browser storage key: one save per brain, so opening another corpus does not overwrite this one. */
export const cle = (d: DonneesCerveau) => {
	let h = 5381;
	for (const c of empreinte(d)) h = (h * 33 + c.charCodeAt(0)) >>> 0;
	return `brainscan:${h.toString(36)}`;
};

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
	const suivi = ['transmis', 'signalements', 'sansReponse'].every((k) => Array.isArray(s.suivi?.[k])) && typeof s.suivi.usage === 'object';
	if (!listes || !suivi || !Array.isArray(s.approuve?.pages) || !Array.isArray(s.approuve?.personnes) || typeof s.redigees !== 'object')
		throw new Error('Sauvegarde incomplète.');
	const { faits, recus, noeuds, liens, approuve, redigees, journal } = s;
	return { faits, recus, noeuds, liens, approuve, redigees, journal, suivi: s.suivi };
}
