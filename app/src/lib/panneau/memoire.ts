import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import type { Instantane, Session } from './session.svelte.ts';

// The number changes with the shape of what is kept: an entry of an older shape is ignored.
const CLE = 'brainscan:session:2';

/** Short fingerprint of the published brain: what was decided on another brain is not replayed on this one. */
function empreinte(donnees: DonneesCerveau) {
	let h = 5381;
	for (const c of JSON.stringify(donnees)) h = (h * 33) ^ c.charCodeAt(0);
	return (h >>> 0).toString(36);
}

/** What the tab kept for this brain, or null. An entry that cannot be read is worth nothing: the visit starts from the published brain. */
function lire(base: string): Instantane | null {
	try {
		const garde = JSON.parse(sessionStorage.getItem(CLE) ?? 'null');
		return garde?.base === base ? garde.etat : null;
	} catch {
		return null;
	}
}

/**
 * Attachment: a reload keeps what the visitor decided. Session storage belongs to one tab, so two tabs
 * never collide, and closing the tab forgets everything. While `pause()` holds, nothing is written:
 * the guided tour plays on the published brain and must not replace what the visitor did.
 */
export function memoire(session: Session, pause: () => boolean) {
	const base = empreinte(session.donnees);
	let lu = false;
	return () => {
		if (!lu) {
			lu = true;
			const etat = lire(base);
			if (etat) session.reprendre(etat);
		}
		// Read before the test, so a change made during a pause still brings this back once it ends.
		const etat = session.instantane;
		if (!pause()) sessionStorage.setItem(CLE, JSON.stringify({ base, etat }));
	};
}
