<script lang="ts">
	// A lifecycle as numbered steps: done, current, to come. Words carry the state, not the colour.
	let { etapes, faites, courante, libelle }: { etapes: readonly string[]; faites: boolean[]; courante: number; libelle: string } = $props();
</script>

<ol class="etapes" aria-label={libelle}>
	{#each etapes as etape, i (etape)}
		<li class:faite={faites[i]} class:courante={i === courante} aria-current={i === courante ? 'step' : undefined}>
			<span class="puce" aria-hidden="true">{faites[i] ? '✓' : i + 1}</span>
			<span class="nom">{etape}</span>
			<span class="sr">{faites[i] ? ' : fait' : i === courante ? ' : en cours' : ' : à venir'}</span>
		</li>
	{/each}
</ol>

<style>
	.etapes { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr)); gap: 0.25rem; margin: 0; padding: 0; list-style: none; counter-reset: none; }
	li { display: flex; flex-direction: column; gap: 0.35rem; padding: 0.55rem 0.5rem 0.5rem; font-size: 0.78rem; color: var(--neutre); border-top: 3px solid var(--surface-2); }
	.faite { color: var(--encre); border-color: var(--neutre); }
	.courante { color: var(--encre); border-color: var(--reparer); font-weight: 600; }
	.puce { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; font: 600 0.72rem var(--police-code); border-radius: 50%; box-shadow: inset 0 0 0 1px currentColor; }
	.courante .puce { color: var(--fond); background: var(--reparer); box-shadow: none; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	@media (max-width: 640px) {
		.etapes { grid-template-columns: 1fr; }
		li { flex-direction: row; align-items: center; padding: 0.3rem 0.5rem; border-top: 0; border-left: 3px solid var(--surface-2); }
		.faite { border-color: var(--neutre); }
		.courante { border-color: var(--reparer); }
	}
</style>
