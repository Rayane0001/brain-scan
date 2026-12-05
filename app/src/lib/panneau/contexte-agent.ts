import { resumePourAgent, type Incident, type RecuTrace } from '@brainscan/moteur/rappel/index.ts';

export function contexteAgent(incidents: Incident[], recus: RecuTrace[]) {
	const actifs = incidents.slice(-50);
	if (!actifs.length) return;
	const faits = new Set(actifs.map((i) => i.fait));
	const contexte = resumePourAgent(actifs, recus.filter((r) => faits.has(r.fait)).slice(-2000));
	for (const i of contexte.incidents) {
		i.corrections = i.corrections.slice(0, 200);
		i.resolution.exceptions = i.resolution.exceptions.slice(0, 50);
	}
	return contexte;
}
