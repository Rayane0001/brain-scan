<script lang="ts">
	import { page } from '$app/state';
	import { chemin } from '#lib/traduire.ts';
	import { lien } from './bandeau.svelte.ts';
	import { AVANCE, estAvance, OPERATIONNEL, type Rubrique } from './rubriques.ts';

	// Persistent on desktop; on a phone, a panel the top bar's Menu button opens.
	let { id, avanceOuvert, ouvert }: { id: string; avanceOuvert: boolean; ouvert: boolean } = $props();
	const avance = $derived(estAvance(chemin()));
	const courant = (r: Rubrique) => chemin().replace(/\/$/, '') === r.chemin;
</script>

<nav {id} class="navigation" class:ouvert aria-label="Centre de contrôle Rappel">
	<a class="marque" href={lien('/scan/rappel', page.url)}>
		<span class="sigle" aria-hidden="true">◎</span>
		<span><b>Rappel</b><small>Centre de contrôle</small></span>
	</a>

	{#if avanceOuvert}
		<div class="mode" role="group" aria-label="Mode">
			<a href={lien('/scan/rappel', page.url)} aria-current={avance ? undefined : 'true'}>Ma session</a>
			<a href={lien('/scan/rappel/avance/scenarios', page.url)} aria-current={avance ? 'true' : undefined} data-testid="mode-avance">Laboratoire</a>
		</div>
		<!-- Two worlds that must not be confused: what the visitor really decided, and made-up data to stress the engine. -->
		<p class="aide">{avance ? 'Données simulées, pour éprouver le moteur.' : 'Vos décisions prises dans le scan.'}</p>
	{/if}

	{#snippet groupe(titre: string, rubriques: Rubrique[])}
		<p class="titre">{titre}</p>
		<ul>
			{#each rubriques as r (r.chemin)}
				<li><a href={lien(r.chemin, page.url)} aria-current={courant(r) ? 'page' : undefined}>{r.libelle}</a></li>
			{/each}
		</ul>
	{/snippet}
	{#if avance && avanceOuvert}
		{@render groupe('Laboratoire', AVANCE)}
	{:else}
		{@render groupe('Ma session', OPERATIONNEL)}
	{/if}

	<a class="retour" href={lien('/scan', page.url, { incident: null })}>Retour au Brain Scan</a>
</nav>

<style>
	.navigation {
		position: sticky;
		top: 0;
		display: flex;
		flex-direction: column;
		gap: 1.2rem;
		height: 100dvh;
		box-sizing: border-box;
		padding: 1.2rem 0.9rem;
		overflow-y: auto;
		background: var(--surface);
		border-right: 1px solid var(--surface-2);
	}
	.marque { display: flex; gap: 0.7rem; align-items: center; color: var(--encre); text-decoration: none; }
	.marque b { display: block; font: 700 1.2rem/1.1 var(--police-titre); }
	.marque small { font: 600 0.66rem var(--police-code); letter-spacing: 0.1em; text-transform: uppercase; color: var(--neutre); }
	.sigle { font-size: 1.6rem; color: var(--conflit); }
	.mode { display: grid; grid-template-columns: 1fr 1fr; padding: 0.2rem; background: var(--fond); border-radius: 999px; }
	.mode a { padding: 0.45rem 0; font-size: 0.82rem; text-align: center; color: var(--discret); text-decoration: none; border-radius: 999px; }
	.mode a[aria-current] { color: var(--fond); background: var(--encre); font-weight: 600; }
	.aide { margin: -0.7rem 0 0; padding: 0 0.6rem; font-size: 0.78rem; line-height: 1.35; color: var(--discret); }
	.titre { margin: 0 0 -0.6rem; padding: 0 0.6rem; font: 600 0.66rem var(--police-code); letter-spacing: 0.1em; text-transform: uppercase; color: var(--neutre); }
	ul { display: grid; gap: 0.15rem; }
	ul a {
		display: block;
		padding: 0.6rem 0.7rem;
		font-size: 0.92rem;
		color: var(--discret);
		text-decoration: none;
		border-left: 2px solid transparent;
	}
	ul a:hover { color: var(--encre); background: color-mix(in srgb, var(--surface-2) 40%, transparent); }
	ul a[aria-current] { color: var(--encre); font-weight: 600; background: var(--fond); border-left-color: var(--encre); }
	.retour { margin-top: auto; font-size: 0.85rem; color: var(--discret); }

	@media (max-width: 900px) {
		.navigation { display: none; }
		.navigation.ouvert {
			position: fixed;
			inset: 3.3rem 0 auto;
			z-index: 2;
			display: flex;
			height: auto;
			max-height: calc(100dvh - 3.3rem);
			border-right: 0;
			border-bottom: 1px solid var(--surface-2);
			box-shadow: 0 1rem 2rem var(--fond);
		}
		.navigation .marque { display: none; }
	}
</style>
