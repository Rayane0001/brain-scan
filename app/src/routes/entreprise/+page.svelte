<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau.svelte';
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { conflits, etatsNoeuds } from '@brainscan/moteur/moteur.ts';
	import { CONTACT } from '#lib/contact.ts';
	import Logo from '#lib/Logo.svelte';

	// For a company that wonders what this would do with its own documents: the problem, the three
	// steps, what it takes to start, and one thing to do next. Every number is counted in the demo's data.
	const enConflit = conflits(donnees.faits);
	const chiffres = [
		{ n: donnees.sections.length, nom: 'pages lues', etat: 'accorde' },
		{ n: enConflit.length, nom: enConflit.length > 1 ? 'faits en conflit' : 'fait en conflit', etat: 'conflit' },
		{
			n: donnees.recus.filter((r) => enConflit.some((f) => f.id === r.fait)).length,
			nom: "réponses d'IA déjà données sur ces faits",
			etat: 'desynchronise'
		}
	];
	// The problem shown, not told: the first contradiction of the demo, one page per value, and how often an AI gave each.
	const exemple = enConflit[0];
	const versions = exemple
		? [...new Set(exemple.enonces.map((e) => e.valeur))].map((valeur) => {
				const enonce = exemple.enonces.find((e) => e.valeur === valeur)!;
				const section = donnees.sections.find((s) => s.id === enonce.section)!;
				const [avant, apres] = section.texte.split(enonce.citation);
				return {
					valeur,
					section,
					passage: [avant, enonce.citation, apres ?? ''],
					donnee: donnees.recus.filter((r) => r.fait === exemple.id && r.valeur_donnee === valeur).length
				};
			})
		: [];

	const etats = etatsNoeuds(donnees, donnees.faits, donnees.recus, { pages: [], personnes: [] });

	const temps = [
		{
			nom: 'Voir',
			texte: 'Votre documentation devient un cerveau. Chaque fait que deux pages énoncent avec deux valeurs différentes s’allume en rouge.'
		},
		{
			nom: 'Trancher',
			texte: 'Les passages côte à côte, avec leurs sources. Tant qu’un humain n’a pas choisi la valeur en vigueur, l’assistant refuse de répondre.'
		},
		{
			nom: 'Réparer',
			texte: 'Les pages qui disent encore l’ancienne valeur, les personnes qui l’ont reçue d’une IA. Un humain approuve chaque correction.'
		}
	];
	const demande = CONTACT && `mailto:${CONTACT}?subject=${encodeURIComponent('Brain Scan : demande de premier scan')}`;
</script>

<svelte:head><title>Pour votre entreprise · Brain Scan</title></svelte:head>

{#snippet actions()}
	<div class="actions">
		<a class="bouton" href="/?demo">Voir la démonstration</a>
		{#if demande}
			<a class="bouton discret" href={demande}>Demander un premier scan</a>
		{:else}
			<a class="bouton discret" href="/">Essayer moi-même</a>
		{/if}
	</div>
{/snippet}

<main class="ui">
	<header>
		<a class="marque" href="/"><Logo /> Brain Scan</a>
		<a class="bouton discret retour" href="/">Retour au cerveau</a>
	</header>

	<section class="accueil">
		<div>
			<h1>Si vos documents se contredisent, votre IA répète la mauvaise version.</h1>
			<p class="chapo">
				Brain Scan lit la documentation de votre entreprise, montre où elle se contredit, bloque l'IA sur ces points et
				fait trancher un humain.
			</p>
			{@render actions()}
		</div>
		<figure>
			<!-- The product itself as the picture: the demo's brain, still, not a mock-up. -->
			<div class="cerveau" inert aria-hidden="true">
				<Cerveau noeuds={donnees.noeuds} liens={donnees.liens} {etats} selection={null} chemin={[]} onde={null} onselect={() => {}} />
			</div>
			<figcaption>
				<span class="etiquette">Dans la démonstration{donnees.fictif ? ' · entreprise fictive' : ''}</span>
				<ul class="chiffres">
					{#each chiffres as c (c.nom)}
						<li class={c.etat}><b>{c.n}</b> {c.nom}</li>
					{/each}
				</ul>
			</figcaption>
		</figure>
	</section>

	{#if exemple}
		<section>
			<h2>Une question, {versions.length} réponses officielles</h2>
			<p class="question">« {exemple.sujet} ? »</p>
			<div class="versions">
				{#each versions as v (v.valeur)}
					<figure>
						<p class="valeur">{v.valeur} {exemple.unite}</p>
						{#if v.donnee}<p class="donnee">Déjà donnée {v.donnee} fois par une IA</p>{/if}
						<blockquote>{v.passage[0]}<mark>{v.passage[1]}</mark>{v.passage[2]}</blockquote>
						<figcaption>{v.section.page} · {v.section.titre}</figcaption>
					</figure>
				{/each}
			</div>
			<p class="suite">
				Les deux pages existent, et rien ne dit à une IA laquelle croire. Avec Brain Scan, elle refuse de répondre tant
				qu'un humain n'a pas dit laquelle est en vigueur.
			</p>
		</section>
	{/if}

	<section>
		<h2>En trois temps</h2>
		<ol class="temps">
			{#each temps as t, i (t.nom)}
				<li>
					<span>{i + 1}</span>
					<h3>{t.nom}</h3>
					<p>{t.texte}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section class="deux">
		<div>
			<h2>Chez vous</h2>
			<dl>
				<dt>Ce qu'il nous faut</dt>
				<dd>Un dossier ou un dépôt Git de fichiers Markdown : un export de votre wiki.</dd>
				<dt>Ce que vous obtenez</dt>
				<dd>Le cerveau de votre documentation, ses contradictions, et un assistant qui cite sa source ou refuse.</dd>
				<dt>Ce qui ne change pas</dt>
				<dd>Vos documents. Brain Scan les lit et propose des corrections ; c'est vous qui les reportez.</dd>
			</dl>
		</div>
		<div>
			<h2>Trois règles, tenues par le code</h2>
			<ul class="regles">
				<li class="ok">L'IA ne donne jamais une valeur : chaque valeur vient d'un document, avec sa source.</li>
				<li class="ok">Sur un fait en conflit, l'assistant refuse de répondre tant qu'un humain n'a pas tranché.</li>
				<li class="ok">Rien n'est envoyé ni corrigé sans l'approbation d'un humain.</li>
			</ul>
			<p>
				Vos autres IA aussi : assistant, chatbot ou agent, toute IA branchée reçoit la valeur en vigueur, ou un refus.
				<a href="/connecter">Connecter une IA</a>
			</p>
		</div>
	</section>

	<section class="fin">
		<h2>Combien de contradictions dans votre documentation ?</h2>
		{@render actions()}
	</section>

	<footer class="trace">
		Prototype présenté à Vibe Coding Arena II, décembre 2026.{#if donnees.fictif}
			La démonstration tourne sur une entreprise fictive.{/if}
	</footer>
</main>

<style>
	main {
		max-width: 68rem;
		margin: 0 auto;
		padding: 0 1.25rem 3rem;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.8rem 0;
	}
	.marque {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.5rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		text-decoration: none;
	}
	section {
		padding: clamp(2rem, 6vw, 4rem) 0;
		border-top: 1px solid var(--surface-2);
	}
	.accueil {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		align-items: center;
		gap: 2rem 3rem;
		border-top: 0;
		padding-top: clamp(1.5rem, 5vw, 3.5rem);
	}
	h1 {
		margin: 0;
		font-size: clamp(2.1rem, 5.2vw, 3.9rem);
		line-height: 1.02;
		letter-spacing: -0.025em;
		color: var(--jaune);
	}
	.chapo {
		max-width: 34rem;
		margin: 1.1rem 0 1.6rem;
		font-size: 1.25rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	.actions .bouton {
		min-height: 3.1rem;
		padding-inline: 1.2rem;
		font-size: 0.95rem;
	}
	figure {
		margin: 0;
	}
	.cerveau {
		aspect-ratio: 1.15;
		background: radial-gradient(60% 55% at 50% 50%, color-mix(in srgb, var(--jaune) 9%, transparent), transparent 72%);
	}
	.chiffres {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin-top: 0.6rem;
		font: 600 0.75rem/1.25 var(--mono);
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.chiffres li {
		padding: 0.6rem 0.8rem 0 0;
		border-top: 4px solid currentColor;
	}
	.chiffres b {
		display: block;
		font-size: 2.4rem;
		line-height: 1;
	}
	.accorde {
		color: var(--jaune);
	}
	.conflit {
		color: var(--rouge);
	}
	.desynchronise {
		color: var(--orange);
	}
	h2 {
		margin: 0 0 1.4rem;
		font-size: clamp(1.5rem, 3.4vw, 2.2rem);
		line-height: 1.1;
	}
	.question {
		margin: -0.8rem 0 1.2rem;
		font-size: 1.25rem;
		color: var(--discret);
	}
	.versions {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
		gap: 1rem;
	}
	.versions figure {
		padding: 1rem 1.1rem 1.1rem;
		background: var(--surface);
		border-top: 4px solid var(--rouge);
	}
	.valeur {
		margin: 0;
		font: 700 clamp(2.2rem, 6vw, 3.2rem) / 1 var(--mono);
		color: var(--rouge);
	}
	.versions figcaption {
		margin-top: 0.5rem;
		font-size: 0.9rem;
		color: var(--discret);
	}
	.versions blockquote {
		margin-top: 0.8rem;
	}
	.donnee {
		margin: 0.4rem 0 0;
		font: 600 0.75rem/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--orange);
	}
	.suite {
		max-width: 40rem;
		margin: 1.4rem 0 0;
		font-size: 1.15rem;
	}
	/* The three steps, in the colours the product gives them: red to see, orange to decide, yellow once repaired. */
	.temps {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1.5rem 2rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.temps li {
		padding-top: 0.9rem;
		border-top: 4px solid var(--rouge);
	}
	.temps li:nth-child(2) {
		border-top-color: var(--orange);
	}
	.temps li:nth-child(3) {
		border-top-color: var(--jaune);
	}
	.temps span {
		font: 700 0.85rem/1 var(--mono);
		color: var(--discret);
	}
	.temps h3 {
		margin: 0.35rem 0 0.4rem;
		font-size: 1.6rem;
		line-height: 1.1;
	}
	.temps p {
		margin: 0;
		color: var(--discret);
	}
	.deux {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 2.5rem 3rem;
	}
	dl {
		margin: 0;
	}
	dt {
		font: 600 0.75rem/1.2 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--jaune);
	}
	dd {
		margin: 0.3rem 0 1.1rem;
	}
	.regles li {
		margin-bottom: 0.7rem;
		padding-left: 1.25rem;
		text-indent: -1.25rem;
		font-weight: 400;
		color: var(--creme);
	}
	.regles li::before {
		color: var(--jaune);
	}
	.deux p {
		margin: 1.3rem 0 0;
		color: var(--discret);
	}
	.fin h2 {
		max-width: 30rem;
	}
	footer {
		padding-top: 1.2rem;
		border-top: 1px solid var(--surface-2);
	}
	@media (max-width: 760px) {
		.accueil,
		.temps,
		.deux {
			grid-template-columns: minmax(0, 1fr);
		}
		.cerveau {
			aspect-ratio: 1.5;
		}
		.chiffres b {
			font-size: 1.9rem;
		}
	}
</style>
