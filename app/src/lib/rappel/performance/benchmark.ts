import { analyserImpact, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
import { genererSynthese, type Melange } from '@brainscan/moteur/rappel/synthese.ts';
import type { Scenario } from '#lib/lab/scenario.ts';

export type PhaseMesuree = 'generation' | 'index' | 'impact' | 'total';
export type MesureBenchmark = {
	taille: number;
	graine: number;
	runs: Record<PhaseMesuree, number[]>;
	affectes: number;
	uniques: number;
	arrete: boolean;
};
export type DemandeBenchmark = {
	scenario: Scenario;
	taille: number;
	essais: number;
	graine: number;
	melange: Melange;
};
export type MessageBenchmark =
	| { type: 'progres'; fait: number; essais: number }
	| { type: 'resultat'; mesure: MesureBenchmark }
	| { type: 'erreur'; message: string };
export type RequeteWorker =
	| ({ type: 'mesurer' } & DemandeBenchmark)
	| { type: 'arreter' };

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function executerBenchmark(
	demande: DemandeBenchmark,
	annulationDemandee: () => boolean,
	progresser: (fait: number, essais: number) => void
): Promise<MesureBenchmark> {
	const { taille, essais, graine, scenario, melange } = demande;
	if (!Number.isInteger(taille) || taille < 1 || taille > 100_000) throw new Error('Taille de benchmark invalide.');
	if (!Number.isInteger(essais) || essais < 1 || essais > 20) throw new Error('Nombre d’exécutions invalide.');
	if (!Number.isInteger(graine)) throw new Error('La graine doit être un entier.');

	const runs: MesureBenchmark['runs'] = { generation: [], index: [], impact: [], total: [] };
	let affectes = 0;
	let uniques = 0;
	let arrete = false;
	for (let i = 0; i < essais; i++) {
		if (annulationDemandee()) {
			arrete = true;
			break;
		}
		const debut = performance.now();
		const synthese = genererSynthese(scenario.donnees, scenario.resolution, { graine, taille, melange });
		const apresGeneration = performance.now();
		await pause();
		if (annulationDemandee()) {
			arrete = true;
			break;
		}
		const debutIndex = performance.now();
		const index = indexerRecus(synthese.recus);
		const apresIndex = performance.now();
		await pause();
		if (annulationDemandee()) {
			arrete = true;
			break;
		}
		const debutImpact = performance.now();
		const impact = analyserImpact(synthese.donnees, scenario.resolution, index, new Set());
		const fin = performance.now();
		await pause();

		runs.generation.push(apresGeneration - debut);
		runs.index.push(apresIndex - debutIndex);
		runs.impact.push(fin - debutImpact);
		runs.total.push(apresGeneration - debut + apresIndex - debutIndex + fin - debutImpact);
		affectes = impact.compteurs.errone;
		uniques = impact.destinataires.length;
		progresser(i + 1, essais);
		if (annulationDemandee()) {
			arrete = i + 1 < essais;
			break;
		}
	}

	return { taille, graine, runs, affectes, uniques, arrete };
}
