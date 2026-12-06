import { onMount } from 'svelte';
import { cle, ecrire, lire } from './sauvegarde.ts';
import type { Session } from './session.svelte.ts';

const chargees = new WeakSet<Session>();

/** Restore once for the shared scan layout, then save from the current view. */
export function persisterSession(session: Session, permis: () => boolean) {
	let message = $state('');
	let pret = $state(false);
	onMount(() => {
		if (permis() && !chargees.has(session)) {
			chargees.add(session);
			const texte = localStorage.getItem(cle(session.donnees));
			if (texte) {
				try {
					session.restaurer(lire(texte, session.donnees));
					message = 'Travail précédent restauré.';
				} catch (e) {
					message = `Sauvegarde ignorée : ${(e as Error).message}`;
				}
			}
		}
		pret = true;
	});
	$effect(() => {
		if (pret && permis()) localStorage.setItem(cle(session.donnees), ecrire(session.instantane, session.donnees));
	});
	return { get message() { return message; } };
}
