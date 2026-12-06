import type { Section } from '@brainscan/moteur/types.ts';
import { jourISO } from '../provenance.ts';
import type { Classement, Impact, Incident, Resolution } from '../types.ts';

export type GenreChrono = 'reponse' | 'source' | 'effet' | 'decision' | 'remediation';
export type EvenementChrono = { date: string | null; genre: GenreChrono; ref: string; classement?: Classement; libelle: string };

const dateOuNull = (date: unknown) => (jourISO(date) ? (date as string) : null);

/** Timeline of what is known: classifications are read from the impact, never recomputed. Unknown dates stay null. */
export function chronologie(impact: Impact, resolution: Resolution, sections: Section[], incident?: Incident | null): EvenementChrono[] {
	if (impact.fait !== resolution.fait || impact.version !== resolution.version) {
		throw new Error('Cet impact ne correspond pas à la décision.');
	}
	if (incident && (incident.fait !== resolution.fait || incident.version !== resolution.version)) {
		throw new Error('Cet incident ne correspond pas à la décision.');
	}
	const evenements: EvenementChrono[] = [];
	const sourcesVues = new Set<string>();
	const parId = new Map(sections.map((s) => [s.id, s]));
	const source = (id: string) => {
		if (sourcesVues.has(id)) return;
		sourcesVues.add(id);
		const s = parId.get(id);
		// Sections carry a commit but no date: the source event stays undated rather than borrowing another date.
		evenements.push({
			date: null, genre: 'source', ref: `section:${id}`,
			libelle: s ? `Source ${s.page} · ${s.titre} (commit ${s.commit})` : `Source inconnue (${id})`
		});
	};

	for (const page of impact.pages) source(page.section);
	for (const { recu, classement } of impact.recus) {
		evenements.push({
			date: dateOuNull(recu.date), genre: 'reponse', ref: `recu:${recu.id}`, classement,
			libelle: `Réponse « ${recu.valeur_donnee} » via ${recu.via}`
		});
		if (typeof recu.section === 'string') source(recu.section);
	}
	if (resolution.nature === 'changement') {
		evenements.push({
			date: dateOuNull(resolution.effetLe), genre: 'effet', ref: `fait:${resolution.fait}`,
			libelle: resolution.effetLe ? `Prise d’effet de « ${resolution.valeur} »` : 'Date d’effet inconnue'
		});
	}
	evenements.push({
		date: dateOuNull(resolution.decideLe), genre: 'decision', ref: `fait:${resolution.fait}`,
		libelle: `Décision v${resolution.version} : « ${resolution.valeur} » par ${resolution.par}`
	});
	for (const correction of Object.values(incident?.corrections ?? {})) {
		for (const e of correction.journal) {
			evenements.push({
				date: dateOuNull(e.t), genre: 'remediation', ref: `correction:${correction.id}`,
				libelle: `${e.type} · ${correction.cible.type} (v${e.version})`
			});
		}
	}
	// Stable sort: dated events by date, undated ones last in their original order.
	return evenements
		.map((e, i) => [e, i] as const)
		.sort(([a, i], [b, j]) => a.date === b.date ? i - j : a.date === null ? 1 : b.date === null ? -1 : a.date < b.date ? -1 : 1)
		.map(([e]) => e);
}
