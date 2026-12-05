// Statistics over repeated runs. Nearest-rank percentiles: no interpolation, every value shown was measured.

export function centile(valeurs: readonly number[], p: number): number {
	if (!valeurs.length) throw new Error('Aucune mesure.');
	if (!(p > 0 && p <= 100)) throw new Error(`Centile invalide : ${p}`);
	const tries = valeurs.toSorted((a, b) => a - b);
	return tries[Math.ceil((p / 100) * tries.length) - 1];
}
export const mediane = (v: readonly number[]) => centile(v, 50);
export const p95 = (v: readonly number[]) => centile(v, 95);
