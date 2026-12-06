<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import { DES_DOCUMENTS, type ActionMenu, type CibleMenu } from '@brainscan/moteur/types.ts';
	import { prefersReducedMotion } from 'svelte/motion';
	import { tick } from 'svelte';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import Logo from '#lib/Logo.svelte';
	import Accroche from '#lib/panneau/Accroche.svelte';
	import Demo from '#lib/panneau/Demo.svelte';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The only wiring in the app: the brain and the panel share one session and nothing else. The /scan layout creates it.
	const session = lireSession();
	const etats = $derived.by(() => {
		const etats = { ...session.etats };
		for (const incident of session.incidentsActifs) {
			for (const { section } of incident.impact.pages) {
				if (etats[section] && etats[section] !== 'conflit') etats[section] = 'desynchronise';
			}
		}
		return etats;
	});
	const chemin = $derived.by(() => {
		const incident = session.incidentChoisi;
		if (!incident) return session.chemin;
		const sections = new Set(incident.impact.pages.map((p) => p.section));
		const voisines = session.liens.filter((l) => l.valide && l.type === 'enonce' && l.source === incident.fait && sections.has(l.cible));
		return [incident.fait, ...voisines.flatMap((l) => [l.cible, incident.fait])];
	});
	afterNavigate(async () => {
		await tick();
		const retour = page.url.searchParams.get('incident');
		if (!retour) return;
		const incident = session.incident(retour);
		if (incident && session.incidentsActifs.includes(incident)) session.selectionner(incident.fait);
	});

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

	const AUTRES = [
		{ id: 'vca', nom: 'Ce hackathon (réel)', court: 'Hackathon' },
		{ id: 'gitlab', nom: 'Vrai handbook (GitLab)', court: 'GitLab' },
		{ id: 'nordia', nom: 'Démo Nordia', court: 'Nordia' }
	];

	let demo = $state(page.url.searchParams.has('demo'));
	// Arriving plays the scan once: conflicts light up one by one while the count climbs. Demo mode plays it as its step 2.
	if (!page.url.searchParams.has('demo')) session.scanner();
	// Decided once, when the page opens: leaving the tour must not write the published brain over the visitor's save.
	const sauvegarde = !page.url.searchParams.has('demo');
	function quitter() {
		demo = false;
		// A reload must not start the tour again. Keep corpus=… (and any other params) when leaving demo.
		if (page.url.searchParams.has('demo')) {
			const url = new URL(page.url.href);
			url.searchParams.delete('demo');
			replaceState(url, {});
		}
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

<main class={{ encadre: demo || accroche }}>
	<header class="ui">
		<!-- The brain holds one tab stop per node: the keyboard can jump straight to the list. -->
		<a class="bouton saut" href="#panneau">Aller au panneau</a>
		<div class="titre">
			<Logo />
			<div>
				<h1><a href="/">Brain Scan</a></h1>
				<p>Où votre entreprise se contredit, et ce qu'il faut réparer.</p>
			</div>
		</div>
		<nav aria-label="Brain Scan">
			<a class="bouton discret" href="/scan/rappel{page.url.search}">Rappel</a>
			{#each AUTRES.filter((a) => a.id !== data.cerveau) as a (a.id)}
				<a class="bouton discret" href={a.id === 'nordia' ? '/scan' : `/scan?corpus=${a.id}`} data-sveltekit-reload>
					<span class="large">{a.nom}</span><span class="etroit">{a.court}</span>
				</a>
			{/each}
			<a class="bouton discret" href="/connecter?corpus={data.cerveau}"><span class="large">Connecter une IA</span><span class="etroit">Connecter</span></a>
			<button class="discret" aria-pressed={demo} onclick={() => (demo ? quitter() : (demo = true))}>Mode démo</button>
		</nav>
	</header>
	<div class="cerveau">
		<Cerveau
			noeuds={session.noeuds}
			liens={session.liens}
			{etats}
			selection={session.selection}
			{chemin}
			onde={prefersReducedMotion.current ? null : session.onde}
			onselect={session.selectionner}
			onlien={session.lier}
			{actions}
		/>
		<!-- One block at a time over the brain: the demo's caption or the welcome. The brain carries its own legend. -->
		{#if demo}
			<Demo {session} onquitter={quitter} />
		{:else if accroche}
			<Accroche {session} onvisite={() => (demo = true)} onfermer={parti} onparti={parti} />
		{/if}
	</div>
	<!-- A visit opened on the tour neither reads nor writes the visitor's save; while the tour plays, nothing is written. -->
	<Panneau {session} corpus={data.cerveau} laboAutorise={data.laboAutorise} accueil={accroche} persister={sauvegarde && !demo} connecter="/connecter?corpus={data.cerveau}" />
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
	}
	/* The name leads back to the landing page. */
	h1 a {
		color: var(--accord);
		text-decoration: none;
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
		/* The caption takes the height it needs: in a fixed row, the brain kept its own minimum height and its legend covered the caption. */
		main.encadre {
			grid-template-rows: auto auto minmax(0, 1fr);
		}
		.encadre .cerveau {
			display: grid;
			grid-template-rows: 34dvh auto;
		}
		/* The brain fits its row: at its own minimum height it overflowed, and the panel hid its legend. */
		.cerveau > :global(.cerveau) {
			min-height: 0;
		}
	}
</style>
