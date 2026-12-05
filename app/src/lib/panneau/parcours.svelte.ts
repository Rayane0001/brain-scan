import { enConflit } from '@brainscan/moteur/moteur.ts';
import type { Session } from './session.svelte.ts';

/** The demo journey on one session: see, decide, repair. Shared by demo mode and the landing page's story. */
export function parcours(session: Session) {
	const cible = session.donnees.faits.find(enConflit);
	if (!cible) throw new Error('Parcours : aucun fait en conflit dans les données');
	const question = `${cible.sujet} ?`;
	const valeur = cible.enonces[0].valeur;

	const etapes = [
		{
			temps: 'Voir',
			texte: "Toute la documentation d'une entreprise : chaque point est une information, chaque trait un lien.",
			action: () => session.remettreAZero()
		},
		{
			temps: 'Voir',
			texte: 'Le scan allume en magenta les faits que deux pages énoncent avec deux valeurs différentes.',
			action: () => session.scanner()
		},
		{
			temps: 'Choisir',
			texte: "On pose la question à l'assistant. Il refuse de répondre : les pages se contredisent.",
			action: () => session.demander(question)
		},
		{
			temps: 'Choisir',
			texte: `Un humain choisit la valeur en vigueur : ${valeur} ${cible.unite}. Tout ce qui porte encore l'ancienne apparaît.`,
			action: () => session.trancher(cible.id, valeur)
		},
		{
			temps: 'Réparer',
			texte: "On approuve les corrections des pages, puis on simule l’envoi aux personnes concernées.",
			action: () => {
				session.toutApprouver(cible.id);
				session.envoyerTout(cible.id);
			}
		},
		{
			temps: 'Réparer',
			texte: "La même question : l'assistant répond maintenant, avec sa source.",
			action: () => session.demander(question)
		}
	];

	let i = $state(0);
	let file = Promise.resolve();

	// Every step builds on the ones before, and the first one resets: any step is reached by replaying from the start.
	// Calls queue up, so fast scrolling or key mashing never interleaves two replays.
	const aller = (n: number) =>
		(file = file.then(async () => {
			for (let k = n > i ? i + 1 : 0; k <= n; k++) await etapes[k].action();
			i = n;
		}));

	return {
		cible,
		question,
		valeur,
		etapes,
		aller,
		get i() {
			return i;
		}
	};
}
