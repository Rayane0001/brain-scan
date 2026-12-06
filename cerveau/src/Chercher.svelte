<script lang="ts">
	import type { Noeud } from '@brainscan/moteur/types.ts';
	import { traducteur } from './langue.ts';

	// With hundreds or thousands of nodes, typing a few letters is faster than flying around: jump straight to one.
	let { noeuds, onselect }: { noeuds: Noeud[]; onselect: (id: string) => void } = $props();

	let texte = $state('');
	const plat = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
	const trouves = $derived(texte.trim() ? noeuds.filter((n) => plat(n.libelle).includes(plat(texte.trim()))).slice(0, 8) : []);
	const id = $props.id();
	const tr = traducteur();

	function choisir(n: Noeud) {
		onselect(n.id);
		texte = '';
	}
</script>

<div class="chercher">
	<label class="sr-only" for="chercher-{id}">{tr('Chercher un nœud', 'Search for a node')}</label>
	<input
		id="chercher-{id}"
		type="search"
		placeholder={tr('Chercher…', 'Search…')}
		autocomplete="off"
		bind:value={texte}
		onkeydown={(e) => e.key === 'Enter' && trouves[0] && choisir(trouves[0])}
	/>
	{#if trouves.length}
		<ul>
			{#each trouves as n (n.id)}
				<li><button onclick={() => choisir(n)}>{n.libelle}</button></li>
			{/each}
		</ul>
	{:else if texte.trim()}
		<p role="status">{tr(`Aucun nœud ne contient « ${texte.trim()} ».`, `No node contains “${texte.trim()}”.`)}</p>
	{/if}
</div>

<style>
	.chercher {
		position: relative;
	}
	input {
		width: 12rem;
		height: 100%;
		padding: 0.35rem 0.6rem;
		font: inherit;
		font-size: 0.8rem;
		color: var(--encre);
		background: var(--surface);
		border: 1px solid var(--surface-2);
		border-radius: 0.4rem;
	}
	input:focus-visible {
		outline: 2px solid var(--accord);
		outline-offset: 1px;
	}
	ul,
	p {
		position: absolute;
		top: calc(100% + 0.3rem);
		right: 0;
		z-index: 2;
		width: 18rem;
		margin: 0;
		padding: 0.3rem;
		list-style: none;
		background: var(--surface);
		border: 1px solid var(--surface-2);
		border-radius: 0.5rem;
	}
	p {
		padding: 0.5rem 0.6rem;
		font-size: 0.85rem;
		color: var(--discret);
	}
	button {
		display: block;
		width: 100%;
		padding: 0.45rem 0.55rem;
		font: inherit;
		font-size: 0.85rem;
		text-align: start;
		color: inherit;
		background: none;
		border: 0;
		border-radius: 0.35rem;
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		background: var(--surface-2);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (max-width: 760px) {
		input {
			width: 8.5rem;
		}
	}
</style>
