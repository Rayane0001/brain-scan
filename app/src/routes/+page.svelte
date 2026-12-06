<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import Langue from '#lib/Langue.svelte';
	import { l, t } from '#lib/traduire.ts';
	import Recit from '#lib/vitrine/Recit.svelte';

	// What the AI may not do, and what happens in its place.
	const regles = [
		[t('Choisir la vérité', 'Choose the truth'), t('Un humain choisit la bonne valeur.', 'A human picks the right value.')],
		[t('Écrire à vos équipes', 'Write to your teams'), t('Un message au modèle fixe, envoyé après votre accord.', 'A message on a fixed template, sent once you approve.')],
		[t('Voir vos clés', 'See your keys'), t('La clé du modèle reste sur le serveur.', 'The model key stays on the server.')],
		[t('Tourner pour rien', 'Run for nothing'), t('Appelée seulement quand la recherche ne trouve rien.', 'Called only when the search finds nothing.')]
	];
</script>

<svelte:head>
	<title>{t('Brain Scan · votre entreprise se contredit', 'Brain Scan · your company contradicts itself')}</title>
	<meta
		name="description"
		content={t(
			"Brain Scan trouve où les documents de votre entreprise se contredisent, empêche votre IA de répéter l'erreur, puis répare les pages et prévient les personnes concernées.",
			"Brain Scan finds where your company's documents contradict each other, stops your AI from repeating the mistake, then fixes the pages and notifies the people concerned."
		)}
	/>
	<!-- The film's poster is the largest thing on the first screen: asked for with the page, not after its styles. -->
	<link rel="preload" as="image" href={t('/film/brain-scan.webp', '/film/brain-scan-en.webp')} fetchpriority="high" />
</svelte:head>

<div class="vitrine ui">
	<header class="nav">
		<div class="borne">
			<a class="marque" href={l('/')} aria-label={t('Brain Scan, accueil', 'Brain Scan, home')}>Brain Scan</a>
			<nav aria-label={t('Principal', 'Main')}>
				<a class="lien-nav" href={l('/connecter')}>{t('Connecter une IA', 'Connect an AI')}</a>
				<Langue />
				<a class="bouton" href={l('/scan?demo')}>{t('Voir la démo', 'See the demo')}</a>
			</nav>
		</div>
	</header>

	<main>
		<Recit />

		<section class="regles borne" aria-labelledby="t-regles">
			<h2 id="t-regles">{t('Ce que l’IA n’a pas le droit de faire.', 'What the AI is not allowed to do.')}</h2>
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
				<h2 id="t-fin">{t('Combien de contradictions chez vous ?', 'How many contradictions in your company?')}</h2>
				<p>{t('La démo complète en six étapes, sans compte.', 'The full demo in six steps, no account.')}</p>
				<a class="bouton cta" href={l('/scan?demo')}>{t('Voir la démo', 'See the demo')}</a>
			</div>
		</section>
	</main>

	<footer class="borne">
		<p class="marque">Brain Scan</p>
		<p>{t('Conçu à Lille pendant la Vibe Coding Arena II, les 5 et 6 décembre 2026, par Family Poulet.', 'Built in Lille during Vibe Coding Arena II, on 5 and 6 December 2026, by Family Poulet.')}</p>
		<p>{t('Nordia est une entreprise fictive : ses pages servent à la démonstration.', 'Nordia is a fictional company: its pages are there for the demonstration.')}</p>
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
	@media (max-width: 60rem) {
		nav {
			gap: var(--s-sm);
			white-space: nowrap;
		}
		.marque {
			font-size: 1.1rem;
			white-space: nowrap;
		}
	}
	/* The narrowest phones: the brand, the two languages and the one action still share a line. */
	@media (max-width: 22.5rem) {
		nav {
			gap: var(--s-xs);
		}
		.marque {
			font-size: 0.95rem;
		}
		.vitrine nav :global(.bouton) {
			padding-inline: 0.6rem;
			font-size: 0.8rem;
		}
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
