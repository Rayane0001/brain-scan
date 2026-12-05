<script lang="ts">
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { enConflit, repondre } from '@brainscan/moteur/moteur.ts';
	import { page } from '$app/state';
	import Recit from '#lib/vitrine/Recit.svelte';

	const cible = donnees.faits.find(enConflit);
	if (!cible) throw new Error('Vitrine : aucun fait en conflit dans les données');
	const appel = '/api/v1/vues/frais/rechercher?q=plafond repas';
	const json = JSON.stringify({ fait: cible.id, reponse: repondre(cible, donnees.sections) }, null, 2);
</script>

<svelte:head>
	<title>Brain Scan · votre entreprise se contredit</title>
	<meta
		name="description"
		content="Brain Scan trouve où les documents de votre entreprise se contredisent, empêche votre IA de répéter l'erreur, puis répare les pages et prévient les personnes concernées."
	/>
</svelte:head>

<div class="vitrine ui">
	<header class="nav">
		<div class="borne">
			<a class="marque" href="/" aria-label="Brain Scan, accueil">Brain Scan</a>
			<nav aria-label="Principal">
				<a class="lien-nav" href="/connecter">Connecter une IA</a>
				<a class="bouton discret" href="/scan?demo">Lancer la démo</a>
			</nav>
		</div>
	</header>

	<main>
		<Recit />

		<section class="api borne" aria-labelledby="t-api">
			<div class="api-texte">
				<h2 id="t-api">Votre IA passe par le cerveau.</h2>
				<p>Elle reçoit une valeur avec sa source, ou un refus quand vos pages se contredisent.</p>
				<a class="bouton discret" href="/connecter">Essayer l’appel</a>
			</div>
			<div class="code">
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
				<pre tabindex="0" aria-label="Appel"><code>curl "{page.url.origin}{appel}"</code></pre>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (same) -->
				<pre tabindex="0" aria-label="Réponse"><code>{json}</code></pre>
			</div>
		</section>

		<section class="regles borne" aria-labelledby="t-regles">
			<h2 id="t-regles">Ce que l’IA n’a pas le droit de faire.</h2>
			<dl>
				<div>
					<dt>Choisir la vérité</dt>
					<dd>Sur un fait en conflit, elle refuse. Un humain choisit la bonne valeur.</dd>
				</div>
				<div>
					<dt>Écrire à vos équipes</dt>
					<dd>Les rappels suivent un modèle fixe, envoyés après votre accord.</dd>
				</div>
				<div>
					<dt>Voir vos clés</dt>
					<dd>La clé du modèle reste sur le serveur, jamais dans le navigateur.</dd>
				</div>
				<div>
					<dt>Tourner pour rien</dt>
					<dd>La recherche répond d’abord. Le modèle n’est appelé que si elle ne trouve rien.</dd>
				</div>
			</dl>
		</section>

		<section class="fin" aria-labelledby="t-fin">
			<div class="borne">
				<h2 id="t-fin">Combien de contradictions chez vous ?</h2>
				<p>La démo complète en six étapes, sans compte, au clavier ou à la souris.</p>
				<a class="bouton cta" href="/scan?demo">Lancer la démo</a>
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
		line-height: 1.55;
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
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.015em;
		text-transform: uppercase;
		overflow-wrap: break-word;
		min-width: 0;
	}
	:global(.vitrine :where(h1)) {
		font-size: clamp(2.6rem, 5.4vw, 6.25rem);
		line-height: 0.92;
	}
	:global(.vitrine :where(h2)) {
		max-width: 18ch;
		font-size: clamp(2.2rem, 4.2vw, 3.75rem);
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
		background: var(--fond);
		border-bottom: 1px solid;
		border-image: var(--chaleur) 1;
	}
	.nav .borne {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 100%;
	}
	.marque {
		font: 800 1.45rem/1 var(--police-titre);
		text-transform: uppercase;
		text-decoration: none;
		color: var(--jaune);
	}
	nav {
		display: flex;
		align-items: center;
		gap: var(--s-lg);
	}
	.lien-nav {
		color: var(--creme);
		text-decoration: none;
	}
	.vitrine :global(.bouton) {
		font-size: 0.95rem;
	}
	:global(.vitrine .cta) {
		min-height: 3.25rem;
		padding-inline: var(--s-lg);
	}

	/* API */
	.api {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--s-2xl);
		align-items: center;
		padding-block: var(--s-4xl);
		border-top: var(--trait);
	}
	.api-texte {
		display: grid;
		justify-items: start;
		gap: var(--s-lg);
	}
	.code {
		display: grid;
		gap: var(--s-xs);
		min-width: 0;
	}
	pre {
		margin: 0;
		padding: var(--s-md) var(--s-lg);
		overflow-x: auto;
		font: 400 0.85rem/1.55 var(--police-texte);
		background: var(--surface);
	}
	pre:first-child {
		color: var(--jaune);
	}

	/* Rules */
	.regles {
		display: grid;
		gap: var(--s-2xl);
		padding-block: var(--s-3xl) var(--s-4xl);
	}
	.regles h2 {
		max-width: 16ch;
		font-size: clamp(2.6rem, 6vw, 5.5rem);
	}
	.regles dl {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		margin: 0;
		border-top: 4px solid var(--jaune);
	}
	.regles dl > div {
		padding: var(--s-lg) var(--s-lg) 0 0;
	}
	.regles dl > div + div {
		padding-left: var(--s-lg);
		border-left: var(--trait);
	}
	.regles dt {
		font: 800 1.6rem/1.05 var(--police-titre);
		text-transform: uppercase;
		text-decoration: line-through 3px var(--rouge);
	}
	.regles dd {
		margin: var(--s-sm) 0 0;
	}

	/* Close: the page's one change of ground. */
	.fin {
		padding-block: var(--s-4xl);
		color: var(--fond);
		background: var(--chaleur);
	}
	.fin .borne {
		display: grid;
		justify-items: start;
		gap: var(--s-lg);
	}
	.fin h2 {
		max-width: 14ch;
		font-size: clamp(2.8rem, 7vw, 6.5rem);
	}
	.fin .cta {
		color: var(--jaune);
		background: var(--fond);
	}
	@media (hover: hover) {
		.lien-nav:hover {
			color: var(--jaune);
		}
		.fin .cta:hover {
			color: var(--fond);
			background: var(--creme);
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
			--cerveau: 42svh;
		}
		.lien-nav {
			display: none;
		}
		.api {
			grid-template-columns: minmax(0, 1fr);
			padding-block: var(--s-3xl);
		}
		.regles dl {
			grid-template-columns: minmax(0, 1fr);
		}
		.regles dl > div + div {
			padding-left: 0;
			border-left: 0;
			border-top: var(--trait);
		}
		.regles dl > div {
			padding-bottom: var(--s-lg);
		}
	}
</style>
