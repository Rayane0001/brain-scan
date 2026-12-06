import { clePage, enConflit, etatFait, reparation } from '@brainscan/moteur/moteur.ts';
import type { Approbations, Fait, Recu } from '@brainscan/moteur/types.ts';
import type { Echange } from './session.svelte.ts';

// What to do next, in one sentence and at most one button: someone who has never seen the product
// can follow the whole journey from this alone.

export const TEMPS = ['Voir', 'Trancher', 'Réparer'] as const;

export type Guide = {
	/** Index in TEMPS of the step in progress; TEMPS.length when nothing is left to do. */
	temps: number;
	texte: string;
	action: { libelle: string; faire: 'ouvrir' | 'demander'; fait: Fait; principale: boolean } | null;
};

type Etat = { faits: Fait[]; recus: Recu[]; approuve: Approbations; choisi: Fait | null; echange: Echange | null };

/** `anglais`: the sentences in English. */
export function guider({ faits, recus, approuve, choisi, echange }: Etat, anglais = false): Guide {
	const t = (fr: string, en: string) => (anglais ? en : fr);
	const etat = (fait: Fait) => etatFait(fait, recus, approuve);
	const demande = (fait: Fait) => echange?.fait?.id === fait.id;

	if (choisi && etat(choisi) === 'conflit') {
		const valeurs = new Set(choisi.enonces.map((e) => e.valeur)).size;
		return {
			temps: 1,
			texte: t(
				`Les pages donnent ${valeurs} valeurs différentes. Choisissez celle qui est en vigueur : d'ici là, l'assistant refuse de répondre.`,
				`The pages give ${valeurs} different values. Choose the one in force: until then, the assistant refuses to answer.`
			),
			action: demande(choisi)
				? null
				: { libelle: t("Demander à l'assistant", 'Ask the assistant'), faire: 'demander', fait: choisi, principale: false }
		};
	}
	if (choisi && etat(choisi) === 'desynchronise') {
		const { pages, personnes } = reparation(choisi, recus);
		const reste =
			pages.filter((e) => !approuve.pages.includes(clePage(choisi.id, e.section))).length +
			personnes.filter((r) => !approuve.personnes.includes(r.id)).length;
		return {
			temps: 2,
			texte: t(
				`Valeur choisie. Il reste ${reste} correction${reste > 1 ? 's' : ''} à approuver ou à envoyer ci-dessous : les pages qui disent encore l'ancienne valeur, les personnes qui l'ont reçue.`,
				`Value chosen. ${reste} correction${reste > 1 ? 's' : ''} left to approve or send below: the pages that still state the old value, the people who received it.`
			),
			action: null
		};
	}
	if (choisi && choisi.verite !== null && !(demande(choisi) && echange?.recu)) {
		return {
			temps: 2,
			texte: t("Réparé. Reposez la question : l'assistant répond maintenant, avec sa source.", 'Repaired. Ask the question again: the assistant now answers, with its source.'),
			action: { libelle: t('Reposer la question', 'Ask again'), faire: 'demander', fait: choisi, principale: true }
		};
	}

	// A repair left half-way comes before the next contradiction: one fact is finished before another is opened.
	const aReparer = faits.find((f) => etat(f) === 'desynchronise');
	if (aReparer) {
		return {
			temps: 2,
			texte: t('Un fait dont la valeur est choisie attend encore ses corrections.', 'A fact whose value is chosen still awaits its corrections.'),
			action: { libelle: t('Ouvrir', 'Open'), faire: 'ouvrir', fait: aReparer, principale: true }
		};
	}
	const conflits = faits.filter(enConflit);
	if (conflits.length) {
		const entame = faits.some((f) => f.verite !== null);
		return {
			temps: 0,
			texte:
				conflits.length > 1
					? t(
							`${conflits.length} faits se contredisent : pour chacun, des pages de l'entreprise donnent des valeurs différentes.`,
							`${conflits.length} facts contradict themselves: for each one, company pages give different values.`
						)
					: t("Un fait se contredit : des pages de l'entreprise donnent des valeurs différentes.", 'One fact contradicts itself: company pages give different values.'),
			action: { libelle: entame ? t('Voir le suivant', 'See the next one') : t('Voir le premier', 'See the first one'), faire: 'ouvrir', fait: conflits[0], principale: true }
		};
	}
	// The ending: what this visit changed, counted from what was approved.
	const n = (nombre: number, un: string, plusieurs: string) => `${nombre} ${nombre > 1 ? plusieurs : un}`;
	const bilan = approuve.pages.length + approuve.personnes.length;
	return {
		temps: TEMPS.length,
		texte:
			(bilan
				? t(
						`Plus aucune contradiction : ${n(approuve.pages.length, 'correction de page approuvée', 'corrections de pages approuvées')}, ${n(approuve.personnes.length, 'personne prévenue', 'personnes prévenues')}. `,
						`No contradiction left: ${n(approuve.pages.length, 'page correction approved', 'page corrections approved')}, ${n(approuve.personnes.length, 'person notified', 'people notified')}. `
					)
				: t('Aucune contradiction. ', 'No contradiction. ')) + t("L'assistant répond sur chaque fait, avec sa source.", 'The assistant answers on every fact, with its source.'),
		action: null
	};
}
