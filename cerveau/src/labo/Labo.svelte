<script lang="ts">
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { etatsNoeuds } from '@brainscan/moteur/moteur.ts';
	import type { PropsCerveau } from '@brainscan/moteur/types.ts';
	import Cerveau from '../Cerveau.svelte';

	// Test bench for the brain alone: no panel, no session, no app. Every prop is driven by hand.
	// Point `Cerveau` at the 3D component to try it.
	let selection = $state<string | null>(null);
	let chemin = $state<string[]>([]);
	let onde = $state<PropsCerveau['onde']>(null);
	let dernierLien = $state('');

	const etats = etatsNoeuds(donnees, donnees.faits, donnees.recus, { pages: [], personnes: [] });
	const premier = donnees.faits[0];
</script>

<main>
	<header>
		<h1>Labo · cerveau seul</h1>
		<button onclick={() => (chemin = [...premier.enonces.map((e) => e.section), premier.id])}>Jouer un chemin</button>
		<button onclick={() => (onde = 'scan')}>Onde : scan</button>
		<button onclick={() => (onde = 'reparation')}>Onde : réparation</button>
		<button
			onclick={() => {
				selection = null;
				chemin = [];
				onde = null;
			}}>Tout effacer</button
		>
		<p>sélection : {selection ?? 'aucune'} · onde : {onde ?? 'aucune'} · {dernierLien}</p>
	</header>
	<Cerveau
		noeuds={donnees.noeuds}
		liens={donnees.liens}
		{etats}
		{selection}
		{chemin}
		{onde}
		onselect={(id) => (selection = id)}
		onlien={(source, cible) => (dernierLien = `lien demandé : ${source} → ${cible}`)}
	/>
</main>

<style>
	main {
		display: grid;
		grid-template-rows: auto 1fr;
		height: 100dvh;
	}
	header {
		padding: 0.6rem 1rem;
	}
	h1 {
		margin: 0 0 0.4rem;
		font-size: 1.1rem;
	}
</style>
