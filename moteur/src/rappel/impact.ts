import type { DonneesCerveau } from '../types.ts';
import { jourISO, lireRecu } from './provenance.ts';
import { preparerClassement } from './temporel.ts';
import type { Classement, Impact, IndexRecus, RecuTrace, Resolution } from './types.ts';

const preuves: Record<Classement, string> = {
	errone: 'La valeur contredit la règle applicable ce jour-là.',
	perime: 'La valeur était correcte avant le changement.',
	exception: 'Une exception approuvée couvre ce destinataire et cette valeur.',
	incertain: 'Les éléments disponibles ne permettent pas de dater la règle applicable.',
	juste: 'La réponse indique la valeur décidée.',
	deja_corrige: 'Une correction a été envoyée ou une réponse juste a suivi.',
	invalide: 'Le reçu est mal formé ou sa référence ou sa date est invalide.'
};

function estPosterieur(suivant: RecuTrace, precedent: RecuTrace): boolean {
	const jourSuivant = suivant.date.slice(0, 10);
	const jourPrecedent = precedent.date.slice(0, 10);
	if (jourSuivant !== jourPrecedent) return jourSuivant > jourPrecedent;
	return suivant.date.length > 10 && precedent.date.length > 10 && Date.parse(suivant.date) > Date.parse(precedent.date);
}

export function analyserImpact(
	donnees: Pick<DonneesCerveau, 'faits' | 'sections'>,
	resolution: Resolution,
	index: IndexRecus,
	dejaCorriges: ReadonlySet<string>
): Impact {
	const fait = donnees.faits.find((f) => f.id === resolution.fait);
	const sections = new Map(donnees.sections.map((s) => [s.id, s]));
	const pages: Impact['pages'] = (fait?.enonces ?? []).filter((e) => e.valeur !== resolution.valeur).map((e) => {
		const section = sections.get(e.section);
		return section
			? { ...e, fait: resolution.fait, page: section.page }
			: { ...e, fait: resolution.fait, page: `Section inconnue (${e.section})`, sectionInconnue: true };
	});
	const classer = preparerClassement(resolution);
	const effet = resolution.nature === 'changement' ? jourISO(resolution.effetLe) : null;
	const justeLePlusRecent = new Map<string, RecuTrace>();
	const recus = (index.parFait.get(resolution.fait) ?? []).map((recu) => {
		const classement = fait && lireRecu(recu) && sections.has(recu.section) ? classer(recu) : 'invalide';
		if (classement === 'juste') {
			const precedent = justeLePlusRecent.get(recu.destinataire);
			if (!precedent || estPosterieur(recu, precedent) ||
				(recu.date.length > 10 && precedent.date === recu.date.slice(0, 10))) {
				justeLePlusRecent.set(recu.destinataire, recu);
			}
		}
		const preuve = classement === 'juste' && effet && recu.date.slice(0, 10) < effet
			? 'La valeur décidée a été communiquée avant l’entrée en vigueur de la règle.'
			: preuves[classement];
		return { recu, classement, preuve };
	});
	const compteurs: Impact['compteurs'] = {
		errone: 0, perime: 0, exception: 0, incertain: 0, juste: 0, deja_corrige: 0, invalide: 0,
		doublons: index.doublonsParFait.get(resolution.fait) ?? 0
	};
	const destinataires = new Set<string>();
	for (const element of recus) {
		const { recu } = element;
		if (element.classement === 'errone') {
			const juste = justeLePlusRecent.get(recu.destinataire);
			if (dejaCorriges.has(recu.id) || (juste && estPosterieur(juste, recu))) {
				element.classement = 'deja_corrige';
				element.preuve = preuves.deja_corrige;
			} else destinataires.add(recu.destinataire);
		}
		compteurs[element.classement]++;
	}
	return { fait: resolution.fait, version: resolution.version, pages, recus, destinataires: [...destinataires], compteurs };
}
