import { expect, it } from 'vitest';
import { donnees } from '../donnees';
import { analyserImpact, indexerRecus, versTrace } from './index.ts';
import type { RecuTrace, Resolution } from './types.ts';

function genererRecus(nombre: number): RecuTrace[] {
	let graine = 0x7d621fc9;
	const aleatoire = () => {
		graine ^= graine << 13;
		graine ^= graine >>> 17;
		graine ^= graine << 5;
		return graine >>> 0;
	};
	const repas = donnees.recus.filter((r) => r.fait === 'F-plafond-repas').map((r) => versTrace(r, 'synthetique'));
	const autre = versTrace(donnees.recus.find((r) => r.fait !== 'F-plafond-repas')!, 'synthetique');
	return Array.from({ length: nombre }, (_, i) => ({
		...(i % 5 === 0 ? autre : repas[aleatoire() % repas.length]),
		id: `P-${i}`, question: `Question simulée ${i} ?`, destinataire: `agent-${aleatoire() % 20_000}`
	}));
}

it('indexe et analyse des historiques synthétiques jusqu’à 100 000 reçus en moins de 2 s', () => {
	const resolution: Resolution = {
		fait: 'F-plafond-repas', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
		effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
	};
	const mesures = [1_000, 10_000, 100_000].map((taille) => {
		const recus = genererRecus(taille);
		const debut = performance.now();
		const index = indexerRecus(recus);
		const impact = analyserImpact(donnees, resolution, index, new Set());
		const ms = performance.now() - debut;
		expect(impact.recus).toHaveLength(taille * 0.8);
		expect(impact.compteurs.doublons).toBe(0);
		expect(impact.compteurs.errone + impact.compteurs.juste + impact.compteurs.deja_corrige).toBe(impact.recus.length);
		return { taille, ms };
	});
	console.info(`Rappel index + impact — ${mesures.map(({ taille, ms }) => `${taille}: ${ms.toFixed(1)} ms`).join(' / ')}`);
	expect(mesures[2].ms).toBeLessThan(2_000);
});
