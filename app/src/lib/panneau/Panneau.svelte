<script lang="ts">
	import { expoOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import Agent from './Agent.svelte';
	import Ajouter from './Ajouter.svelte';
	import Demander from './Demander.svelte';
	import Envois from './Envois.svelte';
	import Faits from './Faits.svelte';
	import Fiche from './Fiche.svelte';
	import Journal from './Journal.svelte';
	import Marque from './Marque.svelte';
	import Noeud from './Noeud.svelte';
	import Sauvegarde from './Sauvegarde.svelte';
	import type { Session } from './session.svelte.ts';

	let { session, persister = false }: { session: Session; persister?: boolean } = $props();

	const compteurs = $derived(
		(
			[
				['accorde', session.compteurs.accordes, session.compteurs.accordes > 1 ? 'accordés' : 'accordé'],
				['conflit', session.compteurs.enConflit, 'en conflit'],
				['desynchronise', session.compteurs.desynchronises, 'à réparer']
			] as const
		).map(([etat, n, nom]) => ({ etat, n, nom }))
	);

	// A new selection is a new subject: back to the top, where the answer and the fact sheet start.
	const enHaut = (element: HTMLElement) => {
		if (session.selection !== undefined) element.scrollTo({ top: 0 }); // reading the selection makes it a dependency
	};
</script>

<aside class="ui" id="panneau" tabindex="-1" {@attach enHaut}>
	<p class="compteurs" data-testid="compteurs">
		{#each compteurs as { etat, n, nom } (etat)}
			<span class={etat}>
				<!-- The one moving part of the panel: a count that changes steps in, so the eye catches it. -->
				{#key n}
					<b in:fly={{ y: 14, duration: prefersReducedMotion.current ? 0 : 320, easing: expoOut }}>{n}</b>
				{/key}
				{nom}
				<Marque {etat} />
			</span>
		{/each}
	</p>

	<Demander {session} />
	{#if session.modele}<Agent {session} />{/if}

	{#if session.faitChoisi}<Fiche {session} />{/if}
	{#if session.noeudChoisi}<Noeud {session} />{/if}
	{#if !session.faitChoisi}<Faits {session} />{/if}
	{#if !session.selection}<Ajouter {session} />{/if}
	{#if session.journal.length}<Journal {session} />{/if}
	{#if session.envois.length}<Envois {session} />{/if}

	<footer>
		{#if session.donnees.fictif}<span class="trace">Entreprise et données fictives.</span>{/if}
		{#if session.donnees.source}
			{@const s = session.donnees.source}
			<span class="trace">Données réelles : <a href={s.url} target="_blank" rel="noreferrer">{s.nom}</a>, licence {s.licence}.</span>
		{/if}
		<Sauvegarde {session} {persister} />
		<button class="discret" onclick={() => session.remettreAZero()}>Remettre à zéro</button>
	</footer>
</aside>

<style>
	aside {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		background: var(--surface);
		border-left: 1px solid var(--surface-2);
	}
	.compteurs {
		position: sticky;
		top: 0;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin: 0;
		font: 600 0.75rem/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		background: var(--surface);
		border-bottom: 1px solid var(--surface-2);
	}
	.compteurs span {
		padding: 0.7rem 0.9rem 0.75rem;
		overflow: hidden;
		border-top: 4px solid currentColor;
	}
	.compteurs b {
		display: block;
		font-size: 2.4rem;
		line-height: 1;
		letter-spacing: 0;
	}
	.accorde {
		color: var(--accord);
	}
	.conflit {
		color: var(--conflit);
	}
	.desynchronise {
		color: var(--reparer);
	}
	footer,
	aside :global(section) {
		margin: 0;
		padding: 1rem 1.1rem 1.1rem;
		border-bottom: 1px solid var(--surface-2);
		/* A block scrolled into view stops under the counters, not behind them. */
		scroll-margin-top: 4.9rem;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		border-bottom: 0;
	}
	aside :global(:is(h2, h3):not(.etiquette)) {
		margin: 0;
		font-size: 1.2rem;
		line-height: 1.25;
	}
	aside :global(h3:not(.etiquette)) {
		font-size: 1rem;
	}
	/* The title of what is open, and the way to close it. */
	aside :global(.tete) {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.8rem;
	}
	aside :global(.fermer) {
		flex: none;
		min-height: 2rem;
		padding: 0.2rem 0.6rem;
		font-size: 0.75rem;
	}
	@media (pointer: coarse) {
		aside :global(.fermer) {
			min-height: 2.75rem;
		}
	}
	@media (max-width: 760px) {
		aside {
			border-left: 0;
			border-top: 1px solid var(--surface-2);
		}
		.compteurs b {
			font-size: 1.9rem;
		}
	}
</style>
