<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau.svelte';
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { iaServeur } from '#lib/assistant/client.ts';
	import Logo from '#lib/Logo.svelte';
	import Accroche from '#lib/panneau/Accroche.svelte';
	import Demo from '#lib/panneau/Demo.svelte';
	import Legende from '#lib/panneau/Legende.svelte';
	import { memoire } from '#lib/panneau/memoire.ts';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { creerSession } from '#lib/panneau/session.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The only wiring in the app: the brain and the panel share one session and nothing else.
	// svelte-ignore state_referenced_locally (whether a model is connected does not change during a visit)
	const session = creerSession(donnees, data.ia ? iaServeur(data.ia) : undefined);

	let demo = $state(page.url.searchParams.has('demo'));
	// The tour plays on the published brain and gives the visitor's own back when it ends: nothing is kept meanwhile.
	const garder = memoire(session, () => demo);
	function quitter() {
		demo = false;
		// A reload must not start the tour again.
		if (page.url.searchParams.has('demo')) replaceState('/', {});
	}

	// The welcome is shown once: once gone, for whatever reason, the server no longer renders it.
	// svelte-ignore state_referenced_locally (decided once, when the page opens)
	let accueil = $state(!demo && data.accueil);
	const parti = () => {
		accueil = false;
		document.cookie = 'brainscan-accueil-vu=1; path=/; SameSite=Lax';
	};
	// Anything the visitor starts takes over from the welcome.
	const accroche = $derived(accueil && !demo && session.selection === null && !session.echange && !session.attente);
</script>

<svelte:head><title>Brain Scan</title></svelte:head>

<main class={{ encadre: demo || accroche }} {@attach garder}>
	<header class="ui">
		<!-- The brain holds one tab stop per node: the keyboard can jump straight to the list. -->
		<a class="bouton saut" href="#panneau">Aller au panneau</a>
		<div class="titre">
			<Logo />
			<div>
				<h1>Brain Scan</h1>
				<p>Où votre entreprise se contredit, et ce qu'il faut réparer.</p>
			</div>
		</div>
		<nav aria-label="Brain Scan">
			<a class="bouton discret" href="/entreprise"><span class="large">Pour votre entreprise</span><span class="etroit">Entreprise</span></a>
			<a class="bouton discret large" href="/connecter">Connecter une IA</a>
			<button class="discret" aria-pressed={demo} onclick={() => (demo ? quitter() : (demo = true))}>Visite guidée</button>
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
		/>
		<!-- One block at a time under the brain: the tour's caption, the welcome, or the legend. -->
		{#if demo}
			<Demo {session} onquitter={quitter} />
		{:else if accroche}
			<Accroche {session} onvisite={() => (demo = true)} onfermer={parti} onparti={parti} />
		{:else}
			<Legende recherche={session.chemin.length > 0} />
		{/if}
	</div>
	<Panneau {session} accueil={accroche} />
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
	.titre {
		display: flex;
		align-items: center;
		gap: 0.7rem;
	}
	h1 {
		margin: 0;
		font-size: 1.6rem;
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--jaune);
	}
	header p {
		margin: 0.15rem 0 0;
		font-size: 0.95rem;
		line-height: 1.2;
		color: var(--discret);
	}
	nav {
		display: flex;
		gap: 0.5rem;
		white-space: nowrap;
	}
	.etroit {
		display: none;
	}
	.cerveau {
		position: relative;
		min-height: 0;
		/* The night around the brain, with the glow of the event's yellow at its heart. */
		background: radial-gradient(55% 50% at 50% 46%, color-mix(in srgb, var(--jaune) 7%, transparent), transparent 72%);
	}
	/* Small screen: the brain stays on top, the panel scrolls under it, like a sheet. */
	@media (max-width: 760px) {
		main {
			grid-template: auto 40dvh minmax(0, 1fr) / minmax(0, 1fr);
		}
		header {
			column-gap: 0.6rem;
			padding: 0.45rem 0.75rem;
		}
		.titre {
			gap: 0.4rem;
		}
		.titre :global(svg) {
			width: 24px;
			height: 24px;
		}
		h1 {
			font-size: 1.2rem;
		}
		header p,
		.large {
			display: none;
		}
		.etroit {
			display: inline;
		}
		nav {
			gap: 0.35rem;
		}
		nav :global(:is(a, button)) {
			padding-inline: 0.5rem;
			font-size: 0.72rem;
		}
		/* The welcome and the tour's caption sit under the brain instead of over it, and the brain gets the room back. */
		main.encadre {
			grid-template-rows: auto 54dvh minmax(0, 1fr);
		}
		.encadre .cerveau {
			display: grid;
			grid-template-rows: minmax(0, 1fr) auto;
		}
	}
</style>
