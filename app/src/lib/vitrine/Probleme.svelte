<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import { l, t } from '#lib/traduire.ts';

	// The problem as one drawing: a question goes down to the pages, the pages disagree, and two AIs do two different things with that.
	type Props = {
		question: string;
		pages: { valeur: string; page: string; url: string }[];
		reponses: number;
		unite: string;
		/** What the classic assistant already answered, and to how many people. */
		donnee: string;
		recus: number;
		responsables: string;
	};
	let { question, pages, reponses, unite, donnee, recus, responsables }: Props = $props();
</script>

<section class="probleme borne" id="refus" aria-labelledby="t-refus">
	<header>
		<h2 id="t-refus">{pages.length} pages, {reponses} {t('réponses', 'answers')}.</h2>
		<p>{t('Une IA classique en répète une au hasard. Brain Scan l’arrête.', 'A classic AI repeats one of them at random. Brain Scan stops it.')}</p>
	</header>

	<div class="schema">
		<p class="question">{question}</p>
		<ol class="rang" style:--n={pages.length} aria-label={t('Ce que disent vos pages', 'What your pages say')}>
			{#each pages as p (p.url)}
				<li class="page">
					<strong>{p.valeur}&nbsp;{unite}</strong>
					<a href={l(p.url)}>{p.page}</a>
				</li>
			{/each}
		</ol>
		<ul class="rang" style:--n={2} aria-label={t('Ce que répond l’IA', 'What the AI answers')}>
			<li class="issue">
				<span class="qui">{t('Une IA classique', 'A classic AI')}</span>
				<strong><del>{donnee}&nbsp;{unite}</del></strong>
				<span>{t(`Déjà répondu à ${recus} salariés.`, `Already given to ${recus} employees.`)}</span>
			</li>
			<li class="issue avec">
				<span class="qui">{t('Avec Brain Scan', 'With Brain Scan')}</span>
				<strong><Forme etat="conflit" /> {t('Pas de réponse.', 'No answer.')}</strong>
				<span>{t('À choisir par :', 'To be chosen by:')} {responsables}.</span>
			</li>
		</ul>
	</div>
</section>

<style>
	.probleme {
		display: grid;
		gap: var(--s-2xl);
		padding-block: var(--s-3xl);
		border-top: var(--trait);
	}
	header {
		display: grid;
		justify-items: center;
		gap: var(--s-md);
		text-align: center;
	}
	header p {
		font-size: 1.15rem;
	}

	.schema {
		--g: var(--s-md);
		--tige: var(--s-xl);
		--fil: 2px solid color-mix(in oklab, var(--encre) 28%, transparent);
		display: grid;
		justify-items: center;
		width: 100%;
		max-width: 62rem;
		margin-inline: auto;
	}
	.question {
		max-width: none;
		padding: var(--s-sm) var(--s-lg);
		font-weight: 600;
		font-size: clamp(1rem, 1.5vw, 1.25rem);
		text-align: center;
		background: var(--surface);
		border: var(--trait);
		border-radius: 999px;
	}

	/* A row hangs from the one above: a trunk, a bar as wide as its outer columns, a stem down to each box. */
	.rang {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: var(--g);
		width: 100%;
		margin: 0;
		padding: var(--tige) 0 0;
		list-style: none;
	}
	.rang::before,
	.rang > li::before {
		content: '';
		position: absolute;
		left: 50%;
		height: calc(var(--tige) / 2);
		border-left: var(--fil);
		translate: -1px;
	}
	.rang::before {
		top: 0;
	}
	.rang > li::before {
		bottom: 100%;
	}
	.rang::after {
		content: '';
		position: absolute;
		top: calc(var(--tige) / 2);
		inset-inline: calc((100% - (var(--n) - 1) * var(--g)) / (2 * var(--n)));
		border-top: var(--fil);
	}
	.rang > li {
		position: relative;
		display: grid;
		align-content: start;
		gap: var(--s-xs);
		min-width: 0;
		padding: var(--s-lg);
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}

	.page {
		justify-items: center;
		text-align: center;
	}
	.page strong {
		font: 700 clamp(1.75rem, 5vw, 3.75rem) / 1 var(--police-titre);
		letter-spacing: -0.04em;
		white-space: nowrap;
		color: var(--conflit);
	}
	.page a {
		font-size: 0.95rem;
	}

	.qui {
		font: 600 0.72rem/1.3 var(--police-code);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--discret);
	}
	.issue strong {
		font: 700 clamp(1.15rem, 2.4vw, 1.9rem) / 1.15 var(--police-titre);
		letter-spacing: -0.03em;
	}
	.issue del {
		text-decoration: line-through 3px var(--conflit);
	}
	.issue > span:last-child {
		color: var(--discret);
	}
	.avec {
		border-color: var(--accord);
	}
	.avec .qui {
		color: var(--accord);
	}

	@media (max-width: 60rem) {
		.probleme {
			gap: var(--s-xl);
			padding-block: var(--s-2xl);
		}
	}
	@media (max-width: 36rem) {
		.schema {
			--g: var(--s-xs);
			--tige: var(--s-lg);
		}
		.rang > li {
			padding: var(--s-md) var(--s-sm);
		}
		.page a,
		.issue > span:last-child {
			font-size: 0.85rem;
		}
	}
</style>
