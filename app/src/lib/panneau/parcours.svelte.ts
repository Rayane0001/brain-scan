import { enConflit } from '@brainscan/moteur/moteur.ts';
import type { Session } from './session.svelte.ts';

/** The demo journey on one session, one step per word. Shared by demo mode and the landing page's story. */
export const TEMPS_DEMO = ['Voir', 'Analyser', 'Trancher', 'Corriger', 'Rappeler', 'Vérifier'] as const;
const TEMPS_EN = ['See', 'Analyse', 'Decide', 'Correct', 'Recall', 'Verify'] as const;

/** `anglais`: the captions in English. The documents keep the language they were written in. */
export function parcours(session: Session, anglais = false) {
	const t = (fr: string, en: string) => (anglais ? en : fr);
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
			texte: t(
				`${n(sections.length, 'page scannée', 'pages scannées')} : ${n(conflits, 'contradiction', 'contradictions')}.`,
				`${n(sections.length, 'page scanned', 'pages scanned')}: ${n(conflits, 'contradiction', 'contradictions')}.`
			),
			action: () => {
				session.remettreAZero();
				return session.scanner();
			}
		},
		{
			texte: t("On pose la question à l'assistant : il refuse, les pages se contredisent.", 'We ask the assistant: it refuses, the pages contradict each other.'),
			action: () => session.demander(question, 'visiteur', 'assistant intégré', true)
		},
		{
			texte: t(`Un humain tranche : ${choisie}.`, `A human decides: ${choisie}.`),
			action: () => session.trancher(cible.id, valeur, 'visiteur', '', undefined, true)
		},
		{
			// The source itself is never edited: what is done here is a correction written, checked and approved.
			texte: t(
				`${n(fausses, 'correction de page approuvée', 'corrections de page approuvées')}. Le code vérifie que l'ancienne valeur n'y est plus.`,
				`${n(fausses, 'page correction approved', 'page corrections approved')}. The code checks that the old value is gone.`
			),
			action: () => session.toutApprouver(cible.id)
		},
		{
			texte: personnes
				? t(
						`${n(personnes, 'personne avait', 'personnes avaient')} reçu ${`${recues[0].valeur_donnee} ${cible.unite}`.trim()} : le correctif part à chacune.`,
						`${n(personnes, 'person had', 'people had')} received ${`${recues[0].valeur_donnee} ${cible.unite}`.trim()}: the fix goes to each of them.`
					)
				: t("Aucune mauvaise réponse n'était partie : personne à prévenir.", 'No wrong answer had gone out: nobody to notify.'),
			// A no-op when nobody was warned.
			action: () => session.envoyerTout(cible.id)
		},
		{
			texte: t("Même question : l'assistant répond, source à l'appui.", 'Same question: the assistant answers, with its source.'),
			action: () => {
				session.verifier();
				return session.demander(question, 'visiteur', 'assistant intégré', true);
			}
		}
	].map((etape, i) => ({ ...etape, temps: TEMPS_DEMO[i], nom: anglais ? TEMPS_EN[i] : TEMPS_DEMO[i] }));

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
