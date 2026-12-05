import type { Incident } from '@brainscan/moteur/rappel/index.ts';
import type { LectureRappel } from '#lib/panneau/contexte.ts';

export function incidentDe(session: LectureRappel, url: { searchParams: Pick<URLSearchParams, 'get'> }): Incident | null {
	const id = url.searchParams.get('incident');
	return id === null ? session.incidentsActifs.at(-1) ?? null : session.incident(id);
}
