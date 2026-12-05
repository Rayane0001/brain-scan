<script lang="ts">
	import { executerRegressions, type LigneRegression } from './regressions.ts';
	import type { Corpus } from './scenario.ts';

	// Run on demand only: no result is shown before it has run in this page, and each run says when and how long.
	let { corpus }: { corpus: Corpus } = $props();
	let passe = $state.raw<{ lignes: LigneRegression[]; ms: number; quand: string } | null>(null);
	const echecs = $derived(passe ? passe.lignes.filter((l) => !l.ok).length : 0);

	function lancer() {
		const t0 = performance.now();
		const lignes = executerRegressions(corpus);
		passe = { lignes, ms: performance.now() - t0, quand: new Date().toLocaleTimeString('fr-FR') };
	}
</script>

<div class="actions">
	<button onclick={lancer}>{passe ? 'Relancer les régressions' : 'Lancer les régressions'}</button>
	<span class="discret-texte">Cas fixes, résultats attendus écrits à la main. La suite automatisée (npm test) reste la référence.</span>
</div>
{#if passe}
	<p class={['bilan', echecs ? 'ko' : 'reussi']} data-testid="regressions-bilan" aria-live="polite">{echecs ? `${echecs} échec(s) sur ${passe.lignes.length}` : `${passe.lignes.length}/${passe.lignes.length} réussies`}</p>
	<p class="discret-texte">Exécutées à {passe.quand} dans ce navigateur, en {passe.ms.toFixed(1)} ms.</p>
	<ul class="cas">
		{#each passe.lignes as l (l.nom)}
			<li class:ko={!l.ok}>
				<details open={!l.ok}>
					<summary><span aria-hidden="true">{l.ok ? '✓' : '✗'}</span> {l.nom} <span class="sr">{l.ok ? 'réussi' : 'échec'}</span></summary>
					<dl>
						<dt>Attendu</dt><dd>{l.attendu}</dd>
						<dt>Obtenu</dt><dd>{l.obtenu}</dd>
						<dt>Pourquoi</dt><dd>{l.explication}</dd>
					</dl>
				</details>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.bilan { margin: 1rem 0 0.2rem; font: 700 1.1rem var(--police-titre); }
	.ko { color: var(--conflit); }
	.cas { display: grid; gap: 1px; margin-top: 0.8rem; background: var(--surface-2); }
	.cas li { padding: 0 0.8rem; background: var(--fond); color: var(--encre); }
	.cas li.ko summary { color: var(--conflit); }
	summary { font-weight: 500; }
	dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.3rem 1rem; margin: 0 0 0.8rem; font-size: 0.85rem; }
	dt { color: var(--neutre); }
	dd { margin: 0; font-family: var(--police-code); font-size: 0.8rem; }
</style>
