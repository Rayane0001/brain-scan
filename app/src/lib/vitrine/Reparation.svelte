<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import { l, t } from '#lib/traduire.ts';

	// The repair as three steps in a row, then the proof: the same question, now answered with its source.
	type Props = {
		question: string;
		unite: string;
		valeur: string;
		/** The values the pages gave, the retained one included. */
		valeurs: string[];
		fausses: { page: string; url: string; valeur: string }[];
		personnes: string[];
		source: { url: string; page: string; titre: string };
	};
	let { question, unite, valeur, valeurs, fausses, personnes, source }: Props = $props();
</script>

<section class="reparation borne" aria-labelledby="t-reparer">
	<header>
		<h2 id="t-reparer">{t('Un humain choisit. Brain Scan répare.', 'A human chooses. Brain Scan repairs.')}</h2>
		<p>{t('L’IA ne décide jamais à votre place.', 'The AI never decides for you.')}</p>
	</header>

	<ol class="etapes">
		<li>
			<h3><b>1</b> {t('Un humain choisit', 'A human chooses')}</h3>
			<ul class="choix">
				{#each valeurs as v (v)}
					<li class={{ retenue: v === valeur }}>
						<strong>{v}&nbsp;{unite}</strong>
						<em>{#if v === valeur}<Forme etat="accorde" /> {t('Retenue', 'Kept')}{:else}{t('Écartée', 'Dismissed')}{/if}</em>
					</li>
				{/each}
			</ul>
		</li>
		<li>
			<h3><b>2</b> {fausses.length} {t('pages corrigées', 'pages corrected')}</h3>
			<ul class="lignes">
				{#each fausses as s (s.url)}
					<li>
						<a href={l(s.url)}>{s.page}</a>
						<span class="diff"><del>{s.valeur}</del><i aria-hidden="true"></i><ins>{valeur}&nbsp;{unite}</ins></span>
					</li>
				{/each}
			</ul>
		</li>
		<li>
			<h3><b>3</b> {personnes.length} {t('personnes prévenues', 'people notified')}</h3>
			<ul class="lignes">
				{#each personnes as p (p)}
					<li>{p} <span class="fait"><Forme etat="accorde" /> {t('correctif envoyé', 'fix sent')}</span></li>
				{/each}
			</ul>
		</li>
	</ol>

	<p class="preuve">
		<span>{question}</span>
		<strong>{valeur}&nbsp;{unite}</strong>
		<a href={l(source.url)}>{source.page}, {source.titre}</a>
	</p>
</section>

<style>
	.reparation {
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
	header h2 {
		max-width: 22ch;
	}
	header p {
		font-size: 1.15rem;
	}

	.etapes {
		--g: var(--s-2xl);
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--g);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.etapes > li {
		position: relative;
		display: grid;
		align-content: start;
		gap: var(--s-md);
		min-width: 0;
	}
	/* A chevron drawn from two borders, in the gap before each next step. */
	.etapes > li + li::before {
		content: '';
		position: absolute;
		top: 0.55rem;
		left: calc(var(--g) / -2 - 0.5rem);
		width: 0.8rem;
		height: 0.8rem;
		border: solid var(--accord);
		border-width: 2px 2px 0 0;
		rotate: 45deg;
	}
	h3 {
		display: flex;
		align-items: center;
		gap: var(--s-sm);
		margin: 0;
		font: 600 1.15rem/1.2 var(--police-titre);
		letter-spacing: -0.02em;
	}
	h3 b {
		display: grid;
		place-items: center;
		flex: none;
		width: 2rem;
		height: 2rem;
		font: 700 0.95rem/1 var(--police-code);
		color: var(--fond);
		background: var(--accord);
		border-radius: 50%;
	}

	.choix {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-xs);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.choix li {
		display: grid;
		gap: var(--s-xs);
		padding: var(--s-md);
		color: var(--discret);
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.choix strong {
		font: 700 clamp(1.6rem, 2.6vw, 2.4rem) / 1 var(--police-titre);
		letter-spacing: -0.04em;
		white-space: nowrap;
		text-decoration: line-through 3px;
	}
	.choix em {
		font: 600 0.72rem/1.3 var(--police-code);
		font-style: normal;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.choix .retenue {
		color: var(--accord);
		border-color: var(--accord);
	}
	.choix .retenue strong {
		text-decoration: none;
	}

	.lignes {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: var(--trait);
	}
	.lignes li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--s-xs) var(--s-md);
		padding-block: var(--s-sm);
		border-bottom: var(--trait);
	}
	.diff {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font: 600 0.95rem/1.2 var(--police-code);
		white-space: nowrap;
	}
	.diff del {
		color: var(--discret);
	}
	.diff ins {
		color: var(--accord);
		text-decoration: none;
	}
	.diff i {
		width: 0.45rem;
		height: 0.45rem;
		border: solid var(--discret);
		border-width: 2px 2px 0 0;
		rotate: 45deg;
	}
	.fait {
		font-size: 0.9rem;
		color: var(--accord);
		white-space: nowrap;
	}

	/* The ending: the question from the top of the page, answered. */
	.preuve {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--s-sm) var(--s-xl);
		max-width: none;
		padding: var(--s-lg) var(--s-xl);
		text-align: center;
		background: var(--surface);
		border: 1px solid var(--accord);
		border-radius: var(--rayon);
	}
	.preuve span {
		color: var(--discret);
	}
	.preuve strong {
		font: 700 clamp(2.6rem, 6vw, 4.5rem) / 1 var(--police-titre);
		letter-spacing: -0.04em;
		white-space: nowrap;
		color: var(--accord);
	}

	@media (max-width: 60rem) {
		.reparation {
			gap: var(--s-xl);
			padding-block: var(--s-2xl);
		}
		.etapes {
			grid-template-columns: minmax(0, 1fr);
			--g: var(--s-xl);
		}
		.etapes > li + li::before {
			display: none;
		}
		.preuve {
			padding: var(--s-lg) var(--s-md);
		}
	}
</style>
