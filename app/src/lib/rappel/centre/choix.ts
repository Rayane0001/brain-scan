import type { Incident } from '@brainscan/moteur/rappel/index.ts';
import type { LectureRappel } from '#lib/panneau/contexte.ts';

export function incidentDe(session: LectureRappel, url: { searchParams: Pick<URLSearchParams, 'get'> }, dernier = true): Incident | null {
	const id = url.searchParams.get('incident');
	return id !== null ? session.incident(id) : dernier ? session.incidentsActifs.at(-1) ?? null : null;
}
