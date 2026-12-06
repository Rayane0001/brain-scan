import { enConflit } from '@brainscan/moteur/moteur.ts';
import type { Session } from './session.svelte.ts';

/** The demo journey on one session, one step per word. Shared by demo mode and the landing page's story. */
export const TEMPS_DEMO = ['Voir', 'Analyser', 'Trancher', 'Corriger', 'Rappeler', 'Vérifier'] as const;

export function parcours(session: Session) {
	const { faits, sections, recus } = session.donnees;
	const cible = faits.find(enConflit);
	if (!cible) throw new Error('Parcours : aucun fait en conflit dans les données');
	const question = `${cible.sujet} ?`;
	const valeur = cible.enonces[0].valeur;
	const choisie = `${valeur} ${cible.unite}`.trim();
	const n = (nombre: number, un: string, plusieurs: string) => `${nombre} ${nombre > 1 ? plusieurs : un}`;
	const conflits = faits.filter(enConflit).length;
	const fausses = cible.enonces.filter((e) => e.valeur !== valeur).length;
	// A real corpus ships no logged answer (a test holds it): there is then nobody to recall, and nobody is invented.
	const recues = recus.filter((r) => r.fait === cible.id && r.valeur_donnee !== valeur);
	const prevenus = [...new Set(recues.map((r) => r.destinataire))];
	const personnes = prevenus.length;
	const page = (id: string) => {
		const s = sections.find((s) => s.id === id);
		if (!s) throw new Error(`Parcours : section ${id} introuvable`);
		return s.page;
	};
	// What each step leaves on screen, in figures and names: the tour draws it next to its caption.
	const bilan = {
		pages: sections.length,
		conflits,
		unite: cible.unite,
		valeurs: [...new Set(cible.enonces.map((e) => e.valeur))],
		corrigees: cible.enonces.filter((e) => e.valeur !== valeur).map((e) => ({ page: page(e.section), valeur: e.valeur })),
		prevenus,
		source: page(cible.enonces[0].section)
	};

	const etapes = [
		{
			texte: `${n(sections.length, 'page scannée', 'pages scannées')} : ${n(conflits, 'contradiction', 'contradictions')}.`,
			action: () => {
				session.remettreAZero();
				return session.scanner();
			}
		},
		{
			texte: "On pose la question à l'assistant : il refuse, les pages se contredisent.",
			action: () => session.demander(question, 'visiteur', 'assistant intégré', true)
		},
		{
			texte: `Un humain tranche : ${choisie}.`,
			action: () => session.trancher(cible.id, valeur, 'visiteur', '', undefined, true)
		},
		{
			// The source itself is never edited: what is done here is a correction written, checked and approved.
			texte: `${n(fausses, 'correction de page approuvée', 'corrections de page approuvées')}. Le code vérifie que l'ancienne valeur n'y est plus.`,
			action: () => session.toutApprouver(cible.id)
		},
		{
			texte: personnes
				? `${n(personnes, 'personne avait', 'personnes avaient')} reçu ${`${recues[0].valeur_donnee} ${cible.unite}`.trim()} : le correctif part à chacune.`
				: "Aucune mauvaise réponse n'était partie : personne à prévenir.",
			// A no-op when nobody was warned.
			action: () => session.envoyerTout(cible.id)
		},
		{
			texte: "Même question : l'assistant répond, source à l'appui.",
			action: () => {
				session.verifier();
				return session.demander(question, 'visiteur', 'assistant intégré', true);
			}
		}
	].map((etape, i) => ({ ...etape, temps: TEMPS_DEMO[i] }));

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
		bilan,
		etapes,
		aller,
		get i() {
			return i;
		}
	};
}
