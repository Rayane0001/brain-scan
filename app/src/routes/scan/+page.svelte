<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import { corpus } from '@brainscan/moteur/donnees.ts';
	import { DES_DOCUMENTS, type ActionMenu, type CibleMenu } from '@brainscan/moteur/types.ts';
	import { page } from '$app/state';
	import { iaServeur } from '#lib/assistant/client.ts';
	import Demo from '#lib/panneau/Demo.svelte';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { creerSession } from '#lib/panneau/session.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The only wiring in the app: the brain and the panel share one session and nothing else.
	// svelte-ignore state_referenced_locally (whether a model is connected does not change during a visit)
	const session = creerSession(corpus[data.cerveau], data.ia ? iaServeur(data.ia, data.cerveau) : undefined);

	// What the brain's right-click menu adds: the session's own actions on that node or link.
	function actions(cible: CibleMenu): ActionMenu[] {
		if ('noeud' in cible) {
			const noeud = session.noeuds.find((n) => n.id === cible.noeud);
			return noeud && !DES_DOCUMENTS.includes(noeud.type) ? [{ libelle: 'Supprimer ce nœud', action: () => session.supprimer(noeud.id) }] : [];
		}
		const lien = session.liens.find((l) => l.source === cible.source && l.cible === cible.cible);
		if (!lien || lien.type === 'enonce') return [];
		return [
			...(lien.valide ? [] : [{ libelle: 'Valider ce lien', action: () => session.validerLien(lien.source, lien.cible) }]),
			{ libelle: 'Supprimer ce lien', action: () => session.supprimerLien(lien.source, lien.cible) }
		];
	}

	let demo = $state(page.url.searchParams.has('demo'));
	// Arriving plays the scan once: conflicts light up one by one while the count climbs. Demo mode plays it as its step 2.
	if (!page.url.searchParams.has('demo')) session.scanner();
</script>

<svelte:head><title>Brain Scan</title></svelte:head>

<main>
	<header class="ui">
		<!-- The brain holds one tab stop per node: the keyboard can jump straight to the list. -->
		<a class="bouton saut" href="#panneau">Aller au panneau</a>
		<div>
			<h1>Brain Scan</h1>
			<p>Où votre entreprise se contredit, et ce qu'il faut réparer.</p>
		</div>
		<nav aria-label="Brain Scan">
			{#if data.cerveau === 'nordia'}
				<a class="bouton discret" href="/scan?corpus=gitlab" data-sveltekit-reload>Vrai handbook (GitLab)</a>
			{:else}
				<a class="bouton discret" href="/scan" data-sveltekit-reload>Démo Nordia</a>
			{/if}
			<a class="bouton discret" href="/connecter">Connecter une IA</a>
			<button class="discret" aria-pressed={demo} onclick={() => (demo = !demo)}>Mode démo</button>
		</nav>
	</header>
	<div class="cerveau">
		<Cerveau
			noeuds={session.noeuds}
			liens={session.liens}
			etats={session.etats}
			selection={session.selection}
			chemin={session.chemin}
			onde={session.onde}
			onselect={session.selectionner}
			onlien={session.lier}
			{actions}
		/>
		{#if demo}<Demo {session} onquitter={() => (demo = false)} />{/if}
	</div>
	<!-- The demo always starts from the same brain: it neither reads nor writes the visitor's save. -->
	<Panneau {session} persister={!page.url.searchParams.has('demo')} />
</main>

<style>
	main {
		display: grid;
		grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) minmax(20rem, 30rem);
		height: 100dvh;
	}
	header {
		position: relative;
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem 1rem;
		padding: 0.6rem 1rem;
		border-bottom: 1px solid var(--surface-2);
	}
	h1 {
		margin: 0;
		font-size: 1.5rem;
		line-height: 1.1;
		letter-spacing: -0.02em;
		color: var(--accord);
	}
	header p {
		margin: 0.1rem 0 0;
		font-size: 0.9rem;
	}
	nav {
		display: flex;
		gap: 0.5rem;
	}
	.cerveau {
		position: relative;
		min-height: 0;
	}
	/* Small screen: the brain stays on top, the panel scrolls under it, like a sheet. */
	@media (max-width: 760px) {
		main {
			grid-template: auto 40dvh minmax(0, 1fr) / minmax(0, 1fr);
		}
		header {
			padding: 0.45rem 0.75rem;
		}
		h1 {
			font-size: 1.25rem;
		}
		header p {
			display: none;
		}
		nav :global(:is(a, button)) {
			padding-inline: 0.6rem;
			font-size: 0.78rem;
		}
	}
</style>
