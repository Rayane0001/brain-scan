<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import type { Lab } from './lab.svelte.ts';

	// Start from a real conflict of the brain: its sources become the scenario's sources.
	let { lab }: { lab: Lab } = $props();
	const cas = $derived(lab.corpus.faits.filter(enConflit));
	const valeurs = (id: string) => [...new Set(lab.corpus.faits.find((f) => f.id === id)?.enonces.map((e) => e.valeur))];
</script>

<ul class="cas" aria-label="Cas de départ">
	{#each cas as f (f.id)}
		<li>
			<button class="carte" aria-pressed={lab.faitCharge === f.id} onclick={() => lab.charger(f.id)}>
				<span class="sujet">{f.sujet}</span>
				<span class="valeurs">{valeurs(f.id).join(' ≠ ')} {f.unite} · {f.enonces.length} sources</span>
			</button>
		</li>
	{/each}
</ul>
<p class="discret-texte">Bibliothèque de cas types (exception, sources contradictoires, preuve manquante…) : en cours d’intégration.</p>

<style>
	.cas { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 0.5rem; margin-bottom: 0.6rem; }
	.carte {
		display: grid;
		justify-items: start;
		gap: 0.3rem;
		width: 100%;
		height: 100%;
		padding: 0.75rem 0.9rem;
		text-align: left;
		color: var(--encre);
		background: var(--fond);
		border-radius: 0;
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.carte[aria-pressed='true'] { color: var(--encre); background: var(--fond); box-shadow: inset 0 0 0 2px var(--encre); }
	@media (hover: hover) { .carte:hover:not([aria-pressed='true']) { color: var(--encre); background: var(--surface-2); } }
	.sujet { font-weight: 600; }
	.valeurs { font: 0.75rem var(--police-code); color: var(--neutre); }
</style>
