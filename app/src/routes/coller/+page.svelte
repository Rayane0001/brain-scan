<script lang="ts">
	import { l } from '#lib/traduire.ts';
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { onMount } from 'svelte';
	import Langue from '#lib/Langue.svelte';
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
	const EXEMPLE = `# Guide du télétravail
Chaque salarié peut télétravailler 2 jours par semaine. Le matériel est commandé sur le portail interne.

# FAQ des nouveaux arrivants
Combien de jours à distance ? Jusqu'à 3 jours par semaine. Les notes de frais sont remboursées sous 30 jours.

# Politique de frais
Les notes de frais sont remboursées sous 45 jours. Le plafond d'un repas est de 25 €.`;
	// ?cas=air-canada opens on the real case (the landing and the pitch link here).
	let texte = $state(page.url.searchParams.get('cas') === 'air-canada' ? AIR_CANADA : EXEMPLE);
	let attente = $state(false);
	let survol = $state(false);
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

	// When each dropped file last changed, by the name of its page: the one date a file carries. Typed or pasted text has none.
	let dates: Record<string, string> = {};

	/** Dropped or chosen files become pages: one « # name » heading each, unless the file already starts with its own. */
	async function lire(fichiers: FileList | null | undefined) {
		if (!fichiers?.length) return;
		erreur = null;
		dates = {};
		try {
			const pages = await Promise.all(
				[...fichiers].map(async (f) => {
					const contenu = (/\.pdf$/i.test(f.name) ? await textePdf(f) : await f.text()).trim();
					const titre = contenu.startsWith('# ');
					const nom = titre ? contenu.split('\n', 1)[0].slice(2).trim() : f.name.replace(/\.[^.]+$/, '');
					// The day as the visitor's clock has it, written YYYY-MM-DD (the Swedish way).
					dates[nom] = new Date(f.lastModified).toLocaleDateString('sv-SE');
					return titre ? contenu : `# ${nom}\n${contenu}`;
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
				corps.sections = corps.sections.map((s) => (dates[s.page] ? { ...s, date: dates[s.page] } : s));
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
		<h1><a href={l('/')}>Brain Scan</a></h1>
		{#if donnees}
			<button class="discret" onclick={recommencer}>Recommencer</button>
		{/if}
		<Langue />
		<a class="bouton discret" href={l('/scan?corpus=vca')}>La démo</a>
	</header>
	{#if donnees}
		{#key donnees}<Resultat {donnees} modele={data.ia} />{/key}
	{:else}
		<form class="ui" onsubmit={scanner}>
			<div class="intro">
				<h2>Collez vos documents.</h2>
				<p class="chapo">Deux pages ou plus : Brain Scan montre où elles se contredisent.</p>
			</div>

			<!-- The whole box takes a drop, so a file let go over the text lands too. -->
			<div
				class={['saisie', { survol }]}
				role="group"
				aria-label="Vos pages"
				ondragover={(e) => {
					e.preventDefault();
					survol = true;
				}}
				ondragleave={() => (survol = false)}
				ondrop={(e) => {
					e.preventDefault();
					survol = false;
					lire(e.dataTransfer?.files);
				}}
			>
				<label class="depot">
					<strong>Glissez ou déposez vos fichiers ici</strong>
					<span>.pdf · .md · .txt</span>
					<input type="file" multiple accept=".pdf,.md,.markdown,.txt,application/pdf,text/plain,text/markdown" onchange={(e) => lire(e.currentTarget.files)} />
				</label>
				<div class="exemples">
					<span>Ou partez d’un exemple :</span>
					<button type="button" class="discret" aria-pressed={texte === EXEMPLE} onclick={() => (texte = EXEMPLE)}>Exemple inventé</button>
					<button type="button" class="discret" aria-pressed={texte === AIR_CANADA} onclick={() => (texte = AIR_CANADA)}>Cas réel : Air Canada</button>
				</div>
				<textarea bind:value={texte} rows="13" aria-label="Vos documents" aria-describedby="taille" required></textarea>
				<p class="note" id="taille">
					<span class={{ trop }}>{texte.length.toLocaleString('fr-FR')} / {MAX.toLocaleString('fr-FR')} caractères</span>
					· un titre <code># Nom</code> par page
				</p>
				{#if !data.ia}
					<p role="alert">L'IA n'est pas branchée sur ce serveur : la lecture de nouveaux documents est indisponible.</p>
				{:else}
					<button class="scanner" disabled={attente || trop}>
						{attente ? `L'IA lit vos documents… (${Math.ceil(texte.length / 7000) * 12} s environ)` : 'Trouver les contradictions'}
					</button>
				{/if}
				{#if erreur}<p role="alert">{erreur}</p>{/if}
			</div>

			<div class="suite">
				<ol>
					<li><b>1</b> L’IA relève les règles.</li>
					<li><b>2</b> Le code vérifie chaque citation, mot pour mot.</li>
					<li><b>3</b> Les pages qui se contredisent s’allument.</li>
				</ol>
				<p class="note">
					Rien n'est gardé sur nos serveurs : le texte part à l'IA le temps de la lecture, les adresses e-mail en sont retirées avant.
					Le résultat reste dans cet onglet jusqu'à sa fermeture.
				</p>
				<p class="note">
					Le cas réel : <a href="https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html" target="_blank" rel="noreferrer">Moffatt v. Air Canada, 2024 BCCRT 149</a>.
				</p>
			</div>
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

	/* What it is on the left, the box to fill on the right; on a phone the box comes straight after the title. */
	form {
		box-sizing: border-box;
		display: grid;
		grid-template: 'intro saisie' auto 'suite saisie' 1fr / minmax(0, 5fr) minmax(0, 7fr);
		gap: 2rem 4rem;
		align-content: start;
		width: min(78rem, 100%);
		margin: 0 auto;
		padding: clamp(1.5rem, 5vw, 4rem) clamp(1rem, 4vw, 3rem) 4rem;
	}
	.intro {
		grid-area: intro;
	}
	.saisie {
		grid-area: saisie;
	}
	.suite {
		grid-area: suite;
	}
	h2 {
		margin: 0 0 1rem;
		font-size: clamp(2.2rem, 3.6vw, 3.25rem);
		line-height: 1.02;
		letter-spacing: -0.035em;
	}
	.chapo {
		margin: 0;
		max-width: 34ch;
		font-size: 1.15rem;
		line-height: 1.5;
	}

	.saisie {
		display: grid;
		gap: 0.9rem;
		padding: 1.25rem;
		background: var(--surface);
		border: 1px solid var(--surface-2);
		border-radius: var(--rayon);
	}
	.saisie.survol {
		border-color: var(--accord);
	}
	.depot {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 0.2rem;
		margin: 0;
		padding: 1.4rem 1rem;
		text-align: center;
		border: 1px dashed var(--discret);
		border-radius: var(--rayon);
		cursor: pointer;
	}
	.depot strong {
		font-size: 1.05rem;
	}
	.depot span {
		font: 600 0.8rem/1.3 var(--mono);
		letter-spacing: 0.06em;
		color: var(--discret);
	}
	.survol .depot {
		border-color: var(--accord);
		color: var(--accord);
	}
	.depot:focus-within {
		outline: 2px solid var(--accord);
		outline-offset: 2px;
	}
	/* Hidden but focusable; the label takes the clicks. */
	.depot input {
		position: absolute;
		inset: 0;
		pointer-events: none;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.exemples {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.9rem;
		color: var(--discret);
	}
	.exemples button {
		min-height: 2.25rem;
		padding-block: 0.3rem;
		font-size: 0.85rem;
	}
	textarea {
		display: block;
		box-sizing: border-box;
		width: 100%;
		padding: 0.8rem;
		font: 0.9rem/1.5 var(--mono);
		color: var(--encre);
		background: var(--fond);
		border: 1px solid var(--surface-2);
		border-radius: 0.6rem;
		resize: vertical;
	}
	.scanner {
		min-height: 3.5rem;
		font-size: 1.05rem;
	}
	.note {
		margin: 0;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--discret);
	}
	.trop {
		color: var(--conflit);
	}
	[role='alert'] {
		margin: 0;
		color: var(--conflit);
	}

	.suite {
		display: grid;
		align-content: start;
		gap: 1rem;
	}
	.suite ol {
		display: grid;
		gap: 0.75rem;
		margin: 0 0 0.5rem;
		padding: 0;
		list-style: none;
	}
	.suite li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-weight: 600;
	}
	.suite b {
		display: grid;
		place-items: center;
		flex: none;
		width: 2rem;
		height: 2rem;
		font: 700 0.95rem/1 var(--mono);
		color: var(--fond);
		background: var(--accord);
		border-radius: 50%;
	}

	@media (max-width: 60rem) {
		form {
			grid-template: 'intro' 'saisie' 'suite' / minmax(0, 1fr);
			gap: 1.5rem;
		}
	}
	@media (max-width: 760px) {
		main.scanne {
			grid-template: auto 40dvh minmax(0, 1fr) / minmax(0, 1fr);
		}
		h1 {
			font-size: 1.2rem;
		}
		/* The button to scan stays within reach on a phone. */
		textarea {
			height: 9rem;
		}
		.saisie {
			padding: 0.9rem;
		}
		.depot {
			padding: 1rem;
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
