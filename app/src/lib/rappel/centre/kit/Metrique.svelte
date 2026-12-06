<script lang="ts">
	import type { Ton } from '../libelles.ts';

	// One figure from the engine, its label, and where to see the detail behind it.
	let { valeur, libelle, href, ton = 'encre', detail, testid }: {
		valeur: number | string; libelle: string; href?: string; ton?: Ton; detail?: string; testid?: string;
	} = $props();
	const affiche = $derived(typeof valeur === 'number' ? valeur.toLocaleString('fr-FR') : valeur);
</script>

<svelte:element this={href ? 'a' : 'div'} {href} class="metrique {ton}">
	<span class="valeur" data-testid={testid}>{affiche}</span>
	<span class="libelle">{libelle}</span>
	{#if detail}<span class="detail">{detail}</span>{/if}
</svelte:element>

<style>
	.metrique {
		display: grid;
		align-content: start;
		gap: 0.25rem;
		padding: 0.9rem 1rem;
		color: var(--encre);
		text-decoration: none;
		background: var(--surface);
		border-top: 3px solid var(--surface-2);
		transition: border-color 0.12s, background-color 0.12s;
	}
	a.metrique:hover { background: color-mix(in srgb, var(--surface-2) 45%, var(--surface)); }
	a.metrique:hover .libelle { text-decoration: underline; }
	.valeur { font: 700 clamp(1.5rem, 3vw, 2.1rem)/1.1 var(--police-titre); }
	.libelle { font: 600 0.72rem/1.3 var(--police-code); letter-spacing: 0.08em; text-transform: uppercase; }
	.detail { font-size: 0.8rem; color: var(--discret); }
	.conflit { border-color: var(--conflit); }
	.conflit .valeur { color: var(--conflit); }
	.reparer { border-color: var(--reparer); }
	.reparer .valeur { color: var(--reparer); }
	.neutre .valeur { color: var(--neutre); }
</style>
