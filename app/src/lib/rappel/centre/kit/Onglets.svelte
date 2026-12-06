<script lang="ts">
	import type { Snippet } from 'svelte';

	// ARIA tabs: arrows move between tabs, Tab goes into the panel.
	type Onglet = { id: string; libelle: string; compte?: number };
	let { onglets, actif = $bindable(), libelle, children }: { onglets: Onglet[]; actif: string; libelle: string; children: Snippet<[string]> } = $props();
	const id = $props.id();
	let boutons: HTMLButtonElement[] = $state([]);

	function clavier(e: KeyboardEvent, i: number) {
		const pas = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: onglets.length - 1 - i }[e.key];
		if (pas === undefined) return;
		e.preventDefault();
		const j = (i + pas + onglets.length) % onglets.length;
		actif = onglets[j].id;
		boutons[j]?.focus();
	}
</script>

<div class="onglets" role="tablist" aria-label={libelle}>
	{#each onglets as o, i (o.id)}
		<button
			bind:this={boutons[i]} role="tab" id="{id}-{o.id}" aria-selected={o.id === actif} aria-controls="{id}-panneau"
			tabindex={o.id === actif ? 0 : -1} onclick={() => (actif = o.id)} onkeydown={(e) => clavier(e, i)}
		>{o.libelle}{#if o.compte !== undefined}<b>{o.compte.toLocaleString('fr-FR')}</b>{/if}</button>
	{/each}
</div>
<div role="tabpanel" id="{id}-panneau" aria-labelledby="{id}-{actif}" tabindex="0">{@render children(actif)}</div>

<style>
	.onglets { display: flex; gap: 0.25rem; overflow-x: auto; border-bottom: 1px solid var(--surface-2); margin-bottom: 1rem; }
	.onglets button {
		min-height: 2.6rem; padding: 0.4rem 0.9rem; font-weight: 500; color: var(--discret); background: none;
		border-radius: 0; box-shadow: inset 0 -2px 0 transparent; white-space: nowrap;
	}
	.onglets button[aria-selected='true'] { color: var(--encre); box-shadow: inset 0 -2px 0 var(--encre); }
	@media (hover: hover) { .onglets button:hover:not([aria-selected='true']) { color: var(--encre); background: none; } }
	.onglets b { margin-left: 0.4em; font: 600 0.75rem var(--police-code); color: var(--neutre); }
	[role='tabpanel']:focus-visible { outline-offset: 4px; }
</style>
