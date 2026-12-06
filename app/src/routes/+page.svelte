<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import Recit from '#lib/vitrine/Recit.svelte';

	// What the AI may not do, and what happens in its place.
	const regles = [
		['Choisir la vérité', 'Un humain choisit la bonne valeur.'],
		['Écrire à vos équipes', 'Un message au modèle fixe, envoyé après votre accord.'],
		['Voir vos clés', 'La clé du modèle reste sur le serveur.'],
		['Tourner pour rien', 'Appelée seulement quand la recherche ne trouve rien.']
	];
</script>

<svelte:head>
	<title>Brain Scan · votre entreprise se contredit</title>
	<meta
		name="description"
		content="Brain Scan trouve où les documents de votre entreprise se contredisent, empêche votre IA de répéter l'erreur, puis répare les pages et prévient les personnes concernées."
	/>
	<!-- The film's poster is the largest thing on the first screen: asked for with the page, not after its styles. -->
	<link rel="preload" as="image" href="/film/brain-scan.webp" fetchpriority="high" />
</svelte:head>

<div class="vitrine ui">
	<header class="nav">
		<div class="borne">
			<a class="marque" href="/" aria-label="Brain Scan, accueil">Brain Scan</a>
			<nav aria-label="Principal">
				<a class="lien-nav" href="/connecter">Connecter une IA</a>
				<a class="bouton" href="/scan?demo">Voir la démo</a>
			</nav>
		</div>
	</header>

	<main>
		<Recit />

		<section class="regles borne" aria-labelledby="t-regles">
			<h2 id="t-regles">Ce que l’IA n’a pas le droit de faire.</h2>
			<ul>
				{#each regles as [interdit, place] (interdit)}
					<li>
						<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M5.3 5.3l13.4 13.4" /></svg>
						<h3>{interdit}</h3>
						<p><Forme etat="accorde" /> {place}</p>
					</li>
				{/each}
			</ul>
		</section>

		<section class="fin" aria-labelledby="t-fin">
			<div class="borne">
				<h2 id="t-fin">Combien de contradictions chez vous ?</h2>
				<p>La démo complète en six étapes, sans compte.</p>
				<a class="bouton cta" href="/scan?demo">Voir la démo</a>
			</div>
		</section>
	</main>

	<footer class="borne">
		<p class="marque">Brain Scan</p>
		<p>Conçu à Lille pendant la Vibe Coding Arena II, les 5 et 6 décembre 2026, par Family Poulet.</p>
		<p>Nordia est une entreprise fictive : ses pages servent à la démonstration.</p>
	</footer>
</div>

<style>
	.vitrine {
		--nav: 4rem;
		--s-xs: 0.5rem;
		--s-sm: 0.75rem;
		--s-md: 1rem;
		--s-lg: 1.5rem;
		--s-xl: 2.5rem;
		--s-2xl: 4rem;
		--s-3xl: 6rem;
		--s-4xl: 9rem;
		--gouttiere: clamp(1rem, 4vw, 3rem);
		--trait: 1px solid var(--surface-2);
		line-height: 1.6;
		/* A faint instrument grid behind everything: the page reads as a lab, not a brochure. */
		background: radial-gradient(circle at 1px 1px, var(--surface-2) 1px, transparent 0) 0 0 / 1.75rem 1.75rem var(--fond);
	}
	:global(html) {
		scroll-padding-top: var(--nav);
	}
	:global(html),
	:global(body) {
		overflow-x: clip;
	}
	:global(.vitrine .borne) {
		width: 100%;
		max-width: 90rem;
		margin-inline: auto;
		padding-inline: var(--gouttiere);
		box-sizing: border-box;
	}

	:global(.vitrine :where(h1, h2)) {
		margin: 0;
		font-family: var(--police-titre);
		font-weight: 700;
		line-height: 1.04;
		letter-spacing: -0.035em;
		overflow-wrap: break-word;
		min-width: 0;
	}
	:global(.vitrine :where(h1)) {
		font-size: clamp(2.4rem, 4.6vw, 5.25rem);
		line-height: 1;
	}
	:global(.vitrine :where(h2)) {
		max-width: 18ch;
		font-size: clamp(1.9rem, 3.3vw, 3rem);
	}
	:global(.vitrine :where(p)) {
		margin: 0;
		max-width: 52ch;
	}

	/* Nav */
	.nav {
		position: sticky;
		top: 0;
		z-index: 300;
		height: var(--nav);
		background: color-mix(in oklab, var(--fond) 78%, transparent);
		backdrop-filter: blur(14px);
		border-bottom: 1px solid;
		border-image: var(--spectre) 1;
	}
	.nav .borne {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 100%;
	}
	.marque {
		font: 700 1.25rem/1 var(--police-titre);
		letter-spacing: -0.03em;
		text-decoration: none;
		color: var(--accord);
	}
	nav {
		display: flex;
		align-items: center;
		gap: var(--s-lg);
	}
	.lien-nav {
		color: var(--encre);
		text-decoration: none;
	}
	.vitrine :global(.bouton) {
		font-size: 0.95rem;
	}
	:global(.vitrine .cta) {
		min-height: 3.25rem;
		padding-inline: var(--s-lg);
	}

	/* Rules: each box is a ban on top, and under the line what happens instead. */
	.regles {
		display: grid;
		gap: var(--s-2xl);
		padding-block: var(--s-3xl) var(--s-4xl);
		border-top: var(--trait);
	}
	.regles h2 {
		max-width: 16ch;
		font-size: clamp(2.2rem, 4.6vw, 4.5rem);
	}
	.regles ul {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--s-md);
	}
	.regles li {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: var(--s-md);
		padding: var(--s-lg);
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.regles svg {
		width: 3rem;
		height: 3rem;
		fill: none;
		stroke: var(--conflit);
		stroke-width: 2;
		stroke-linecap: round;
	}
	.regles h3 {
		margin: 0;
		font: 600 1.35rem/1.15 var(--police-titre);
		letter-spacing: -0.02em;
	}
	.regles li p {
		padding-top: var(--s-md);
		border-top: var(--trait);
	}

	/* Close: the page's one change of ground. */
	.fin {
		padding-block: var(--s-4xl);
		color: var(--fond);
		background: var(--accord);
	}
	.fin .borne {
		display: grid;
		justify-items: start;
		gap: var(--s-lg);
	}
	.fin h2 {
		max-width: 14ch;
		font-size: clamp(2.4rem, 5.5vw, 5.25rem);
	}
	.fin .cta {
		color: var(--accord);
		background: var(--fond);
	}
	@media (hover: hover) {
		.lien-nav:hover {
			color: var(--accord);
		}
		.fin .cta:hover {
			color: var(--fond);
			background: var(--encre);
		}
	}
	.fin :global(:focus-visible) {
		outline-color: var(--fond);
	}

	footer {
		display: grid;
		gap: var(--s-xs);
		padding-block: var(--s-2xl);
		color: var(--discret);
		font-size: 0.9rem;
	}

	/* Below 60rem: one column, the nav keeps its one action. */
	@media (max-width: 60rem) {
		.vitrine {
			--nav: 3.5rem;
		}
		.lien-nav {
			display: none;
		}
		.regles ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 36rem) {
		.regles ul {
			grid-template-columns: minmax(0, 1fr);
		}
		/* On a phone the sign sits beside the title: four boxes stay short. */
		.regles li {
			grid-template: auto auto / auto minmax(0, 1fr);
			align-items: center;
		}
		.regles svg {
			width: 2.25rem;
			height: 2.25rem;
		}
		.regles li p {
			grid-column: 1 / -1;
		}
	}
</style>
