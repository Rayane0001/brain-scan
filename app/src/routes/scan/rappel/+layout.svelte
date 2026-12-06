<script lang="ts">
	import '#lib/rappel/centre/centre.css';
	import { afterNavigate } from '$app/navigation';
	import { persisterSession } from '#lib/panneau/persistance.svelte.ts';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { page } from '$app/state';
	import Langue from '#lib/Langue.svelte';
	import { chemin } from '#lib/traduire.ts';
	import { creerBandeau, GENRES, lien, type Bandeau } from '#lib/rappel/centre/bandeau.svelte.ts';
	import Navigation from '#lib/rappel/centre/Navigation.svelte';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import { estAvance, rubrique } from '#lib/rappel/centre/rubriques.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const bandeau = creerBandeau();
	const session = lireSession();
	const persistance = persisterSession(session, () => true);
	let menu = $state(false);
	let ouvrir: HTMLButtonElement;
	afterNavigate(() => (menu = false));

	const avance = $derived(estAvance(chemin()));
	const ici = $derived(rubrique(chemin()));
	const incident = $derived(incidentDe(session, page.url, ici?.chemin !== '/scan/rappel/recus'));
	const actuel: Bandeau = $derived(bandeau.actuel ?? {
		genre: avance ? 'simulation' : 'session',
		source: avance ? 'Scénario synthétique' : data.corpus.nom,
		incident: avance || !incident ? null : session.faits.find((f) => f.id === incident.fait)?.sujet ?? incident.fait,
		version: avance ? null : incident?.version ?? null
	});
</script>

<svelte:head><title>{ici ? `${ici.libelle} · ` : ''}Rappel · Brain Scan</title></svelte:head>

<svelte:window onkeydown={(e) => { if (menu && e.key === 'Escape') { menu = false; ouvrir?.focus(); } }} />

<div class="centre ui">
	<a class="saut bouton" href="#contenu">Aller au contenu</a>
	<header class="haut">
		<button bind:this={ouvrir} class="discret ouvrir" aria-expanded={menu} aria-controls="navigation" onclick={() => (menu = !menu)}>
			<span aria-hidden="true">☰</span> Menu
		</button>
		<a class="marque" href={lien('/scan/rappel', page.url)}><span class="sigle" aria-hidden="true">◎</span> Rappel</a>
	</header>

	<Navigation id="navigation" avanceOuvert={data.laboAutorise} ouvert={menu} />

	<div class="principal">
		<div class="contexte" aria-label="Contexte">
			<nav class="fil" aria-label="Fil d’Ariane">
				<ol>
					<li><a href={lien('/scan', page.url, { incident: null })}>Brain Scan</a></li>
					<li><a href={lien('/scan/rappel', page.url)}>Rappel</a></li>
					{#if avance}<li><span>Laboratoire</span></li>{/if}
					{#if ici && ici.chemin !== '/scan/rappel'}<li><span aria-current="page">{ici.libelle}</span></li>{/if}
				</ol>
			</nav>
			<dl class="puces">
				<div><dt>{actuel?.genre === 'simulation' ? 'Source' : 'Corpus'}</dt><dd>{actuel?.source ?? data.corpus.nom}</dd></div>
				{#if actuel?.incident}
					<div><dt>Incident</dt><dd data-testid="contexte-incident">{actuel.version === null ? actuel.incident : `${actuel.incident} · décision v${actuel.version}`}</dd></div>
				{/if}
				{#if actuel}
					<div class="genre {actuel.genre}"><dt class="sr">Nature des données</dt><dd data-testid="contexte-genre">{GENRES[actuel.genre]}</dd></div>
				{/if}
			</dl>
			<Langue />
		</div>
		<main id="contenu" tabindex="-1">
			{#if persistance.message.startsWith('Sauvegarde ignorée')}<p role="status">{persistance.message}</p>{/if}
			{@render children()}
		</main>
	</div>
</div>

<style>
	.centre {
		--nav: 15.5rem;
		display: grid;
		grid-template-columns: var(--nav) minmax(0, 1fr);
		min-height: 100dvh;
		background: var(--fond);
	}
	.haut { display: none; }
	.principal { display: flex; flex-direction: column; min-width: 0; }
	.contexte {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.5rem;
		align-items: center;
		justify-content: space-between;
		padding: 0.7rem clamp(1rem, 3vw, 2.2rem);
		background: color-mix(in srgb, var(--fond) 92%, transparent);
		backdrop-filter: blur(6px);
		border-bottom: 1px solid var(--surface-2);
	}
	.fil ol { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; padding: 0; list-style: none; font-size: 0.85rem; }
	.fil li + li::before { content: '›'; margin-right: 0.4rem; color: var(--neutre); }
	.fil a { color: var(--discret); }
	.fil [aria-current] { color: var(--encre); font-weight: 600; }
	.puces { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; }
	.puces div { display: flex; gap: 0.4rem; align-items: baseline; padding: 0.2rem 0.65rem; font-size: 0.8rem; background: var(--surface); border-radius: 999px; }
	.puces dt { font: 600 0.68rem var(--police-code); letter-spacing: 0.08em; text-transform: uppercase; color: var(--neutre); }
	.puces dd { margin: 0; }
	.genre.simulation { color: var(--machine); box-shadow: inset 0 0 0 1px var(--machine); background: none; }
	.genre.session { box-shadow: inset 0 0 0 1px var(--surface-2); background: none; }
	main { flex: 1; width: 100%; max-width: 76rem; box-sizing: border-box; padding: clamp(1rem, 3vw, 2.2rem); }
	main:focus { outline: none; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

	@media (max-width: 900px) {
		.centre { grid-template-columns: minmax(0, 1fr); }
		.haut {
			position: sticky;
			top: 0;
			z-index: 3;
			display: flex;
			align-items: center;
			gap: 0.8rem;
			padding: 0.5rem 0.8rem;
			background: var(--fond);
			border-bottom: 1px solid var(--surface-2);
		}
		.contexte { position: static; }
		.ouvrir { min-height: 2.5rem; padding: 0.3rem 0.9rem; }
		.marque { font: 700 1rem var(--police-titre); color: var(--encre); text-decoration: none; }
		.sigle { color: var(--conflit); }
	}
</style>
