<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
	import { conflits, enConflit } from '@brainscan/moteur/moteur.ts';
	import { page } from '$app/state';
	import { parcours } from '#lib/panneau/parcours.svelte.ts';
	import { creerSession } from '#lib/panneau/session.svelte.ts';

	// The pitch deck, on the deployed site: the jury's machine only needs the URL. The real brain behind
	// the slides replays the demo journey; each slide names the step it shows. The captions carry the spoken
	// line, since the battles run without sound.
	const session = creerSession(donnees);
	const journee = parcours(session);
	const { cible, valeur } = journee;
	const section = session.section;

	const recus = donnees.recus.filter((r) => r.fait === cible.id && r.valeur_donnee !== valeur);
	if (recus.length === 0) throw new Error('Pitch : aucune réponse déjà donnée à réparer');
	const ancienne = recus[0].valeur_donnee;
	const valeurs = [...new Set(cible.enonces.map((e) => e.valeur))];
	const pagesFausses = cible.enonces.filter((e) => e.valeur !== valeur).length;
	const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

	// Proof on a real company's documentation: GitLab's public handbook, read at a pinned commit.
	const gitlab = corpus.gitlab;
	const reel = gitlab.faits.find(enConflit);
	if (!reel) throw new Error('Pitch : aucun conflit dans le cerveau GitLab');
	const sectionReelle = (id: string) => {
		const s = gitlab.sections.find((x) => x.id === id);
		if (!s) throw new Error(`Pitch : section GitLab inconnue ${id}`);
		return s;
	};

	const diapos = [
		{ etape: 0, legende: 'Dans chaque entreprise, deux pages finissent par dire deux choses différentes.' },
		{ etape: 1, legende: 'Personne ne le voit. Et l’IA interne répète la mauvaise version, avec aplomb.' },
		{ etape: 2, legende: 'Brain Scan lit toute la documentation et allume chaque contradiction. L’IA refuse d’y répondre.' },
		{ etape: 3, legende: 'Un humain choisit la bonne valeur. Brain Scan sait qui a reçu l’ancienne.' },
		{ etape: 5, legende: 'Les pages sont corrigées, les personnes prévenues, et l’IA répond avec sa source.' },
		{ etape: 5, legende: 'Pas qu’une démo : sur le vrai manuel de GitLab, deux plafonds pour le même repas.' },
		{ etape: 5, legende: 'Toute IA de l’entreprise passe par le cerveau, par une API ou par MCP.' },
		{ etape: 5, legende: 'Combien de contradictions chez vous\u00a0? La démo est en ligne, sans compte.' }
	];
	let i = $state(0);

	const aller = (n: number) => (i = Math.max(0, Math.min(diapos.length - 1, n)));
	$effect(() => {
		journee.aller(diapos[i].etape);
	});

	const touches: Record<string, () => void> = {
		ArrowRight: () => aller(i + 1),
		ArrowDown: () => aller(i + 1),
		PageDown: () => aller(i + 1),
		' ': () => aller(i + 1),
		ArrowLeft: () => aller(i - 1),
		ArrowUp: () => aller(i - 1),
		PageUp: () => aller(i - 1),
		Home: () => aller(0),
		End: () => aller(diapos.length - 1)
	};
	const touche = (e: KeyboardEvent) => {
		// Space and arrows keep their own job on a focused control.
		if (e.target instanceof HTMLElement && e.target.closest('a, button, input, select, textarea')) return;
		const agir = touches[e.key];
		if (!agir) return;
		e.preventDefault();
		agir();
	};
</script>

<svelte:head>
	<title>Brain Scan · pitch</title>
</svelte:head>
<svelte:window onkeydown={touche} />

<div class="deck ui">
	<header>
		<a class="marque" href="/">Brain Scan</a>
		<p class="compteur" aria-live="polite">{i + 1} / {diapos.length}</p>
	</header>

	<main>
		{#key i}
			<section class="diapo" aria-roledescription="diapositive" aria-label="{i + 1} sur {diapos.length}">
				{#if i === 0}
					<h1>Votre entreprise se contredit.</h1>
					<p class="sous">Et son IA répète la mauvaise version.</p>
				{:else if i === 1}
					<h2>{cible.enonces.length} pages, {valeurs.length} réponses.</h2>
					<ul class="valeurs">
						{#each cible.enonces as e (e.section)}
							<li>
								<strong>{e.valeur}&nbsp;{cible.unite}</strong>
								<span>{section(e.section).page}</span>
							</li>
						{/each}
					</ul>
					<p>L’IA a déjà répondu {ancienne}&nbsp;{cible.unite} à {pluriel(recus.length, 'personne')}.</p>
				{:else if i === 2}
					<h2>Voir.</h2>
					<p class="sous">
						{conflits(donnees.faits).length} contradictions sur {donnees.sections.length} pages. Sur chacune, l’IA dit « je ne réponds pas ».
					</p>
				{:else if i === 3}
					<h2>Trancher.</h2>
					<p class="sous">Un humain choisit {valeur}&nbsp;{cible.unite}. Le code vérifie, l’IA ne décide jamais.</p>
				{:else if i === 4}
					<h2>Réparer.</h2>
					<p class="sous">
						{pluriel(pagesFausses, 'page')} à corriger, {pluriel(recus.length, 'personne')} à prévenir, puis l’IA répond
						{valeur}&nbsp;{cible.unite} avec sa source.
					</p>
				{:else if i === 5}
					<h2>Et chez GitLab&nbsp;?</h2>
					<ul class="valeurs">
						{#each reel.enonces as e (e.section)}
							<li>
								<strong>{e.valeur}&nbsp;{reel.unite}</strong>
								<a href={sectionReelle(e.section).url}>{sectionReelle(e.section).page}</a>
							</li>
						{/each}
					</ul>
					<p>Même repas d’équipe, deux plafonds par personne, dans leur manuel public.</p>
					<a class="bouton discret" href="/scan?corpus=gitlab">Scanner GitLab</a>
				{:else if i === 6}
					<h2>Une source de vérité pour toutes vos IA.</h2>
					<pre><code>GET /api/v1/vues/frais/rechercher?q=…
MCP /mcp/frais</code></pre>
				{:else}
					<h2>Combien de contradictions chez vous&nbsp;?</h2>
					<a class="bouton cta" href="/scan?demo">Lancer la démo</a>
					<p class="url">{page.url.host}</p>
				{/if}
			</section>
		{/key}

		<div class="cerveau">
			<Cerveau
				noeuds={session.noeuds}
				liens={session.liens}
				etats={session.etats}
				selection={session.selection}
				chemin={session.chemin}
				onde={session.onde}
				onselect={session.selectionner}
				halo
			/>
		</div>
	</main>

	<footer>
		<p class="legende">{diapos[i].legende}</p>
		<nav aria-label="Diapositives">
			<button class="discret" onclick={() => aller(i - 1)} disabled={i === 0} aria-label="Diapositive précédente">←</button>
			<button class="discret" onclick={() => aller(i + 1)} disabled={i === diapos.length - 1} aria-label="Diapositive suivante">→</button>
		</nav>
	</footer>
</div>

<style>
	.deck {
		--g: clamp(1rem, 4vw, 3.5rem);
		/* Sized on the screen like a real slide: on a 1080p projector the text grows instead of capping out. */
		font-size: clamp(1rem, 2.4vmin, 2.25rem);
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		height: 100dvh;
		overflow: hidden;
		background: radial-gradient(circle at 1px 1px, var(--surface-2) 1px, transparent 0) 0 0 / 1.75rem 1.75rem var(--fond);
	}
	header,
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 1rem var(--g);
		z-index: 2;
	}
	header {
		border-bottom: 1px solid;
		border-image: var(--spectre) 1;
	}
	.marque {
		font: 700 1.25em/1 var(--police-titre);
		letter-spacing: -0.03em;
		text-decoration: none;
		color: var(--accord);
	}
	.compteur {
		margin: 0;
		font: 600 0.8em var(--police-code);
		color: var(--discret);
	}

	main {
		display: grid;
		grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
		min-height: 0;
	}
	.diapo {
		grid-area: 1 / 1;
		z-index: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: start;
		gap: 1.5rem;
		padding-inline: var(--g);
		animation: entree 0.45s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	@keyframes entree {
		from {
			opacity: 0;
			translate: 0 1.5rem;
		}
	}
	.diapo :global(:is(h1, h2)) {
		margin: 0;
		font: 700 min(2.6em, 4.2vw) / 1 var(--police-titre);
		letter-spacing: -0.045em;
		text-wrap: balance;
	}
	.diapo h1 {
		max-width: 12ch;
		font-size: min(4em, 6vw);
	}
	.diapo p {
		margin: 0;
		max-width: 34ch;
		font-size: 1.15em;
		line-height: 1.4;
	}
	.sous {
		color: var(--discret);
	}
	.valeurs {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--surface-2);
	}
	.valeurs li {
		display: flex;
		align-items: baseline;
		gap: 1.25rem;
		padding-block: 0.6rem;
		border-bottom: 1px solid var(--surface-2);
		font-size: 1em;
	}
	.valeurs strong {
		min-width: 4ch;
		flex-shrink: 0;
		white-space: nowrap;
		font: 700 2.2em / 1 var(--police-titre);
		letter-spacing: -0.04em;
		color: var(--conflit);
	}
	pre {
		box-sizing: border-box;
		margin: 0;
		max-width: 100%;
		padding: 1rem 1.5rem;
		overflow-x: auto;
		font: 400 0.85em / 1.7 var(--police-code);
		color: var(--accord);
		background: var(--surface);
		border: 1px solid var(--surface-2);
		border-radius: var(--rayon);
	}
	.cta {
		min-height: 3.5rem;
		padding-inline: 2rem;
		font-size: 1em;
	}
	.url {
		font-family: var(--police-code);
		color: var(--machine);
	}

	.cerveau {
		grid-area: 1 / 2;
		min-height: 0;
		mask-image: radial-gradient(closest-side, var(--fond) 60%, transparent);
	}
	/* No WebGL on the room's machine: the brain's list fallback has no place on a slide, the slides tell it alone. */
	main:has(:global(.erreur)) {
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
	}
	main:has(:global(.erreur)) .cerveau {
		display: none;
	}
	main:has(:global(.erreur)) .diapo {
		grid-area: 1 / 1;
	}
	.cerveau :global(:is(.outils, .legende, .consigne)) {
		display: none;
	}

	/* A node's label runs off a 4:3 projector's edge, and the slide already names the fact. Transparent, not
	   removed: it is the node button's accessible name. Important beats the brain's own hover and selection rules. */
	.cerveau :global(.etiquette) {
		opacity: 0 !important;
	}

	/* The caption bar: the spoken line, legible from the back of a room. */
	.legende {
		margin: 0;
		max-width: 60ch;
		font-size: 1.05em;
		line-height: 1.35;
	}
	nav {
		display: flex;
		gap: 0.5rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.diapo {
			animation: none;
		}
	}
	/* Narrow screens: the brain on top, the slide under it. */
	@media (max-width: 60rem) {
		main {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: 38% minmax(0, 1fr);
		}
		.cerveau {
			grid-area: 1 / 1;
			mask-image: linear-gradient(var(--fond) 70%, transparent);
		}
		.diapo :global(h2) {
			font-size: 2.2em;
		}
		.diapo h1 {
			font-size: 2.6em;
		}
		.diapo {
			grid-area: 2 / 1;
			justify-content: start;
			overflow-y: auto;
		}
	}
</style>
