<script lang="ts">
	import { executerRegressions, type LigneRegression } from './regressions.ts';

	import type { Corpus } from './scenario.ts';
	let { corpus }: { corpus: Corpus } = $props();

	let lignes = $state.raw<LigneRegression[]>([]);
	const echecs = $derived(lignes.filter((l) => !l.ok).length);
</script>

<section aria-labelledby="t-regressions">
	<h2 id="t-regressions">7 · Régressions</h2>
	<p class="note">Scénarios fixes, résultats attendus écrits à la main ; exécute <code>analyserImpact</code>, <code>validerProposition</code> et <code>verifierApresResolution</code>.</p>
	<div class="actions"><button class="primaire" onclick={() => (lignes = executerRegressions(corpus))}>Lancer les régressions</button></div>
	{#if lignes.length}
		<p data-testid="regressions-bilan" class={echecs ? 'ko' : 'ok'} aria-live="polite">
			{echecs ? `${echecs} échec(s) sur ${lignes.length}` : `${lignes.length}/${lignes.length} réussies`}
		</p>
		<table>
			<thead><tr><th>Scénario</th><th>Attendu</th><th>Obtenu</th><th>OK</th><th>Explication</th></tr></thead>
			<tbody>
				{#each lignes as l (l.nom)}
					<tr>
						<td>{l.nom}</td><td>{l.attendu}</td><td>{l.obtenu}</td>
						<td class={l.ok ? 'ok' : 'ko'}>{l.ok ? '✓' : '✗'}<span class="sr">{l.ok ? 'réussi' : 'échec'}</span></td>
						<td>{l.explication}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</section>

<style>
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
