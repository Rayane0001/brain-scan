import { expect, it } from 'vitest';
import type { DonneesCerveau, Fait, Section } from '../types.ts';
import { analyserImpact, indexerRecus } from './index.ts';
import type { RecuTrace, Resolution } from './types.ts';

const section: Section = {
	id: 'regle', page: 'Guide', titre: 'Règles de frais', url: 'https://example.test/guide',
	commit: 'benchmark', texte: 'Repas : 28 €. Train : 12 km.'
};
const cible: Fait = {
	id: 'f-repas', sujet: 'Repas', unite: '€', verite: null, tranche_par: null,
	enonces: [{ section: section.id, valeur: '28', citation: 'Repas : 28 €.' }]
};
const autre: Fait = {
	id: 'f-train', sujet: 'Train', unite: 'km', verite: null, tranche_par: null,
	enonces: [{ section: section.id, valeur: '12', citation: 'Train : 12 km.' }]
};
const corpus: Pick<DonneesCerveau, 'faits' | 'sections'> = { faits: [cible, autre], sections: [section] };
const resolution: Resolution = {
	fait: cible.id, valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
};
type RuntimeProcess = {
	version: string;
	memoryUsage: () => { heapUsed: number };
	report: { getReport: () => { header: { osName: string; osRelease: string; cpus: { model: string }[] } } };
};
const runtime = (globalThis as typeof globalThis & { process: RuntimeProcess }).process;

function prng(initialSeed: number) {
	let seed = initialSeed >>> 0;
	return () => {
		seed = (seed + 0x6d2b79f5) >>> 0;
		let value = seed;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
	};
}

function historyOf(size: number): RecuTrace[] {
	const random = prng(0x5eed1234);
	const history: RecuTrace[] = [];
	let previous: RecuTrace | undefined;
	for (let index = 0; index < size; index++) {
		if (previous && index % 10 === 0) {
			history.push({ ...previous, id: index % 20 === 0 ? `copy-${index}` : previous.id });
			continue;
		}
		const fait = random() < 0.34 ? autre : cible;
		previous = {
			id: `receipt-${index}`,
			question: `Question ${index}`,
			fait: fait.id,
			valeur_donnee: fait === cible && random() < 0.8 ? '20' : fait === cible ? '28' : '12',
			section: section.id,
			destinataire: `person-${Math.floor(random() * 20_000)}`,
			date: index % 29 === 0 ? '' : `2026-11-${String((index % 28) + 1).padStart(2, '0')}`,
			via: 'assistant',
			origine: 'synthetique',
			commit: section.commit
		};
		history.push(previous);
	}
	return history;
}

it('mesure l’indexation et l’analyse sur des historiques synthétiques reproductibles', () => {
	const mesures: { taille: number; indexMs: number; impactMs: number; totalMs: number; heapDelta: number; recus: number; destinataires: number }[] = [];
	for (const taille of [1_000, 10_000, 100_000]) {
		const recus = historyOf(taille);
		const heapAvant = runtime.memoryUsage().heapUsed;
		const debutIndex = Date.now();
		const index = indexerRecus(recus);
		const finIndex = Date.now();
		const impact = analyserImpact(corpus, resolution, index, new Set());
		const finImpact = Date.now();
		const heapApres = runtime.memoryUsage().heapUsed;
		const comptesClasses = Object.entries(impact.compteurs)
			.filter(([classe]) => classe !== 'doublons')
			.reduce((total, [, nombre]) => total + nombre, 0);

		expect(comptesClasses).toBe(impact.recus.length);
		expect(impact.destinataires.length).toBeLessThanOrEqual(impact.recus.length);
		expect(index.doublons + [...index.parFait.values()].reduce((total, faits) => total + faits.length, 0))
			.toBe(recus.length);

		mesures.push({
			taille,
			indexMs: finIndex - debutIndex,
			impactMs: finImpact - finIndex,
			totalMs: finImpact - debutIndex,
			heapDelta: heapApres - heapAvant,
			recus: impact.recus.length,
			destinataires: impact.destinataires.length
		});
	}

	const maximum = mesures[mesures.length - 1];
	expect(maximum.totalMs).toBeLessThan(3_000);
	const { osName, osRelease, cpus } = runtime.report.getReport().header;
	if (!cpus[0]?.model) throw new Error('Modèle CPU absent du rapport de diagnostic Node.');
	const machine = `${runtime.version} | ${osName} ${osRelease} | ${cpus[0].model}`;
	const tableau = [
		'taille | index ms | impact ms | total ms | heap delta approx. (bytes) | reçus affectés | destinataires uniques',
		...mesures.map((mesure) => [
			mesure.taille,
			mesure.indexMs.toFixed(2),
			mesure.impactMs.toFixed(2),
			mesure.totalMs.toFixed(2),
			mesure.heapDelta,
			mesure.recus,
			mesure.destinataires
		].join(' | '))
	].join('\n');
	console.info(`Machine: ${machine}\n${tableau}`);
});
