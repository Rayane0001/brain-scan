<script lang="ts">
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { onMount } from 'svelte';
	import Logo from '#lib/Logo.svelte';
	import { textePdf } from '#lib/pdf.ts';
	import { page } from '$app/state';
	import Resultat from './Resultat.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// A real case, one click away: the two texts a tribunal compared (Moffatt v. Air Canada, 2024 BCCRT 149), quoted from the decision.
	const AIR_CANADA = `# Réponse de l'assistant d'Air Canada (citée au §15 de la décision)
Air Canada offers reduced bereavement fares if you need to travel because of an imminent death or a death in your immediate family. If you need to travel immediately or have already travelled and would like to submit your ticket for a reduced bereavement rate, kindly do so within 90 days of the date your ticket was issued by completing our Ticket Refund Application form.

# Page « Bereavement travel » d'Air Canada (résumée au §17 de la décision)
The bereavement policy does not apply to requests for bereavement consideration after travel has been completed.`;
	// An invented example, so the box is never empty: the visitor replaces it with their own pages.
	// ?cas=air-canada opens on the real case (the pitch links here).
	let texte = $state(page.url.searchParams.get('cas') === 'air-canada' ? AIR_CANADA : `# Guide du télétravail
Chaque salarié peut télétravailler 2 jours par semaine. Le matériel est commandé sur le portail interne.

# FAQ des nouveaux arrivants
Combien de jours à distance ? Jusqu'à 3 jours par semaine. Les notes de frais sont remboursées sous 30 jours.

# Politique de frais
Les notes de frais sont remboursées sous 45 jours. Le plafond d'un repas est de 25 €.`);
	let attente = $state(false);
	let erreur = $state<string | null>(null);
	let donnees = $state.raw<DonneesCerveau | null>(null);
	// The last scan survives a reload, or a phone dropping the tab in the background; closing the tab forgets it. Never sent anywhere.
	const CLE = 'brainscan-colle';
	onMount(() => {
		const garde = sessionStorage.getItem(CLE);
		if (garde) donnees = avecSources(JSON.parse(garde));
	});
	function recommencer() {
		sessionStorage.removeItem(CLE);
		donnees = null;
	}

	const MAX = 20_000;
	let trop = $derived(texte.length > MAX);

	/** Dropped or chosen files become pages: one « # name » heading each, unless the file already starts with its own. */
	async function lire(fichiers: FileList | null | undefined) {
		if (!fichiers?.length) return;
		erreur = null;
		try {
			const pages = await Promise.all(
				[...fichiers].map(async (f) => {
					const contenu = (/\.pdf$/i.test(f.name) ? await textePdf(f) : await f.text()).trim();
					return contenu.startsWith('# ') ? contenu : `# ${f.name.replace(/\.[^.]+$/, '')}\n${contenu}`;
				})
			);
			texte = pages.join('\n\n');
		} catch (e) {
			erreur = e instanceof Error ? e.message : String(e);
		}
	}

	/** A pasted page has no address: its source link opens the page as it was pasted, in plain text (never run as HTML). */
	const avecSources = (d: DonneesCerveau): DonneesCerveau => ({
		...d,
		sections: d.sections.map((s) => ({
			...s,
			url: URL.createObjectURL(new Blob([`${s.page} · ${s.titre}\n\n${s.texte}`], { type: 'text/plain;charset=utf-8' }))
		}))
	});

	async function scanner(e: SubmitEvent) {
		e.preventDefault();
		attente = true;
		erreur = null;
		try {
			const reponse = await fetch('/api/scan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texte }) });
			const corps: DonneesCerveau & { message?: string } = await reponse.json();
			if (reponse.ok) {
				sessionStorage.setItem(CLE, JSON.stringify(corps));
				donnees = avecSources(corps);
			}
			else erreur = corps.message ?? `Le serveur a refusé (erreur ${reponse.status}).`;
		} catch {
			erreur = 'Le serveur est injoignable ou sa réponse est illisible.';
		} finally {
			attente = false;
		}
	}
</script>

<svelte:head><title>Brain Scan · vos documents</title></svelte:head>

<main class={{ scanne: donnees }}>
	<header class="ui">
		<Logo />
		<h1><a href="/">Brain Scan</a></h1>
		{#if donnees}
			<button class="discret" onclick={recommencer}>Recommencer</button>
		{/if}
		<a class="bouton discret" href="/scan?corpus=vca">La démo</a>
	</header>
	{#if donnees}
		{#key donnees}<Resultat {donnees} modele={data.ia} />{/key}
	{:else}
		<form class="ui" onsubmit={scanner}>
			<h2>Collez vos documents.</h2>
			<p>Deux pages ou plus, un titre <code># Nom</code> par page. L'IA relève les règles, le code vérifie chaque citation mot pour mot, et les pages qui se contredisent s'allument.</p>
			<textarea
				bind:value={texte}
				rows="14"
				aria-label="Vos documents"
				aria-describedby="taille"
				required
				ondragover={(e) => e.preventDefault()}
				ondrop={(e) => {
					e.preventDefault();
					lire(e.dataTransfer?.files);
				}}
			></textarea>
			<p class="note" id="taille">
				<span class={{ trop }}>{texte.length.toLocaleString('fr-FR')} / {MAX.toLocaleString('fr-FR')} caractères</span> ·
				<label class="fichiers">ou déposez vos fichiers .pdf / .md / .txt<input type="file" multiple accept=".pdf,.md,.markdown,.txt,application/pdf,text/plain,text/markdown" onchange={(e) => lire(e.currentTarget.files)} /></label>
			</p>
			<p class="note">
				Un cas réel :
				<button type="button" class="lien" onclick={() => (texte = AIR_CANADA)}>le chatbot d'Air Canada contre sa propre page</button>
				(<a href="https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html" target="_blank" rel="noreferrer">décision 2024 BCCRT 149</a>).
			</p>
			{#if !data.ia}
				<p role="alert">L'IA n'est pas branchée sur ce serveur : la lecture de nouveaux documents est indisponible.</p>
			{:else}
				<button disabled={attente || trop}>{attente ? `L'IA lit vos documents… (${Math.ceil(texte.length / 7000) * 6} s environ)` : 'Scanner'}</button>
			{/if}
			{#if erreur}<p role="alert">{erreur}</p>{/if}
			<p class="note">Rien n'est gardé sur nos serveurs : le texte part à l'IA le temps de la lecture, les adresses e-mail en sont retirées avant. Le résultat reste dans cet onglet jusqu'à sa fermeture.</p>
		</form>
	{/if}
</main>

<style>
	main {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		min-height: 100dvh;
	}
	main.scanne {
		grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) minmax(20rem, 30rem);
		height: 100dvh;
	}
	header {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.6rem 1rem;
		border-bottom: 1px solid var(--surface-2);
	}
	h1 {
		margin: 0 auto 0 0;
		font-size: 1.6rem;
		line-height: 1;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	h1 a {
		color: var(--accord);
		text-decoration: none;
	}
	form {
		box-sizing: border-box;
		width: min(46rem, 100%);
		margin: 0 auto;
		padding: 1.2rem 1rem 3rem;
	}
	h2 {
		margin: 1.2rem 0 0.4rem;
		font-size: clamp(2rem, 6vw, 3.2rem);
		line-height: 1.05;
		letter-spacing: -0.02em;
		color: var(--accord);
	}
	textarea {
		display: block;
		box-sizing: border-box;
		width: 100%;
		margin: 1rem 0 0.5rem;
		padding: 0.8rem;
		font: 0.9rem/1.5 var(--mono);
		color: var(--encre);
		background: var(--surface);
		border: 1px solid var(--surface-2);
	}
	.note {
		font-size: 0.85rem;
		color: var(--discret);
	}
	.trop {
		color: var(--conflit);
	}
	button.lien {
		all: unset;
		color: var(--accord);
		text-decoration: underline;
		cursor: pointer;
	}
	button.lien:focus-visible {
		outline: 2px solid var(--accord);
		outline-offset: 2px;
	}
	.fichiers {
		position: relative;
		color: var(--accord);
		text-decoration: underline;
		cursor: pointer;
	}
	.fichiers:focus-within {
		outline: 2px solid var(--accord);
		outline-offset: 2px;
	}
	/* Hidden but focusable; the label takes the clicks. */
	.fichiers input {
		position: absolute;
		inset: 0;
		pointer-events: none;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	[role='alert'] {
		color: var(--conflit);
	}
	@media (max-width: 760px) {
		main.scanne {
			grid-template: auto 40dvh minmax(0, 1fr) / minmax(0, 1fr);
		}
		h1 {
			font-size: 1.2rem;
		}
		/* The Scan button stays above the fold of a phone. */
		textarea {
			height: 10rem;
		}
		header {
			gap: 0.4rem;
			padding: 0.45rem 0.75rem;
		}
		header > :global(:is(a, button)) {
			padding-inline: 0.6rem;
			font-size: 0.72rem;
		}
	}
</style>
