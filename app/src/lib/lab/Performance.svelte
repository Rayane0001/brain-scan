<script lang="ts">
	import { analyserImpact, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
	import { genererSynthese } from '@brainscan/moteur/rappel/synthese.ts';
	import type { Lab } from './lab.svelte.ts';

	// Runs in the browser only: the measures describe this device, not the server.
	let { lab }: { lab: Lab } = $props();
	type Mesure = { taille: number; generation: number; index: number; impact: number; total: number; affectes: number; uniques: number; memoire: string };
	let mesures = $state.raw<Mesure[]>([]);
	let enCours = $state<number | null>(null);
	let confirmer = $state(false);
	let erreur = $state<string | null>(null);

	const memoire = (): number | null =>
		(performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;

	function mesurer(taille: number) {
		if (taille === 100_000 && !confirmer) return void (confirmer = true);
		confirmer = false;
		erreur = null;
		const scenario = lab.scenario;
		if (!scenario) return void (erreur = 'Construisez d’abord un scénario valide.');
		enCours = taille;
		// Let the "en cours" state paint before the synchronous run blocks the thread.
		setTimeout(() => {
			try {
				const t0 = performance.now();
				const s = genererSynthese(scenario.donnees, scenario.resolution, { graine: lab.graine, taille, melange: $state.snapshot(lab.melange) });
				const t1 = performance.now();
				const index = indexerRecus(s.recus);
				const t2 = performance.now();
				const impact = analyserImpact(s.donnees, scenario.resolution, index, new Set());
				const t3 = performance.now();
				const apres = memoire();
				mesures = [...mesures, {
					taille, generation: t1 - t0, index: t2 - t1, impact: t3 - t2, total: t3 - t0,
					affectes: impact.compteurs.errone, uniques: impact.destinataires.length,
					// Chrome-only and coarse: the heap in use after the run, not a precise per-run cost.
					memoire: apres === null ? 'non mesurable ici' : `tas ≈ ${(apres / 1048576).toFixed(0)} Mo`
				}];
			} catch (e) {
				erreur = e instanceof Error ? e.message : String(e);
			} finally {
				enCours = null;
			}
		}, 20);
	}
	const ms = (n: number) => `${n.toFixed(1)} ms`;
</script>

<section aria-labelledby="t-perf">
	<h2 id="t-perf">6 · Performance <span class="badge synth">synthétique</span></h2>
	<p class="note">Génération, index et impact mesurés avec <code>performance.now()</code> dans ce navigateur, sur le scénario et le mélange courants.</p>
	<div class="actions">
		{#each [100, 1000, 10000] as n (n)}
			<button onclick={() => mesurer(n)} disabled={enCours !== null}>Mesurer {n.toLocaleString('fr-FR')}</button>
		{/each}
		<button onclick={() => mesurer(100_000)} disabled={enCours !== null} class:primaire={confirmer}>
			{confirmer ? 'Confirmer 100 000 (lourd)' : 'Mesurer 100 000'}
		</button>
		{#if enCours}<span aria-live="polite">Mesure de {enCours.toLocaleString('fr-FR')} en cours…</span>{/if}
	</div>
	{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
	{#if mesures.length}
		<table>
			<thead><tr><th>Taille</th><th>Génération</th><th>Index</th><th>Impact</th><th>Total</th><th>Reçus à corriger</th><th>Destinataires uniques</th><th>Mémoire</th></tr></thead>
			<tbody>
				{#each mesures as m, i (i)}
					<tr>
						<td>{m.taille.toLocaleString('fr-FR')}</td><td>{ms(m.generation)}</td><td>{ms(m.index)}</td><td>{ms(m.impact)}</td>
						<td><b>{ms(m.total)}</b></td><td>{m.affectes}</td><td>{m.uniques}</td><td>{m.memoire}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</section>
