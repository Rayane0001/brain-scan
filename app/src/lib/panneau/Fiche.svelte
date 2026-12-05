<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import Marque from './Marque.svelte';
	import Reparer from './Reparer.svelte';
	import Responsable from './Responsable.svelte';
	import type { Session } from './session.svelte.ts';

	// Decide: what each page says about one fact, one column per value, then the repair.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const versions = $derived(
		fait
			? [...new Set(fait.enonces.map((e) => e.valeur))].map((valeur) => ({
					valeur,
					enonces: fait.enonces.filter((e) => e.valeur === valeur),
					// How many answers an AI already gave with this value: what makes a wrong page costly.
					donnee: session.recus.filter((r) => r.fait === fait.id && r.valeur_donnee === valeur).length
				}))
			: []
	);

	function citer(texte: string, citation: string) {
		const i = texte.indexOf(citation);
		return i < 0 ? [texte, '', ''] : [texte.slice(0, i), citation, texte.slice(i + citation.length)];
	}
</script>

{#if fait}
	{@const conflit = enConflit(fait)}
	{@const etat = session.etats[fait.id]}
	<section id="fiche" aria-labelledby="titre-fait">
		<div class="tete">
			<h2 id="titre-fait">{fait.sujet}</h2>
			<button class="discret fermer" onclick={() => session.selectionner(null)}>Fermer</button>
		</div>

		<p class="statut">
			{#if conflit}
				<strong class="conflit"><Marque etat="conflit" /> Valeur à choisir</strong>
				{fait.enonces.length} pages, {versions.length} valeurs différentes.
			{:else if fait.verite !== null}
				{#if etat === 'desynchronise'}
					<strong class="desynchronise"><Marque etat="desynchronise" /> À réparer</strong>
				{:else}
					<strong class="accorde"><Marque etat="accorde" /> Accordé</strong>
				{/if}
				Valeur en vigueur : <b>{fait.verite} {fait.unite}</b>, choisie par {fait.tranche_par === 'visiteur'
					? 'vous'
					: fait.tranche_par}.
				{#if session.choixAnnulable}
					<button class="annuler" onclick={() => session.annulerChoix(fait.id)}>Revenir sur ce choix</button>
				{/if}
			{:else}
				<strong class="accorde"><Marque etat="accorde" /> Accordé</strong>
				{fait.enonces.length > 1 ? `Les ${fait.enonces.length} pages disent la même chose.` : 'Une seule page en parle.'}
			{/if}
		</p>

		<Responsable {session} {fait} />

		<div class={['versions', { deux: versions.length === 2 }]}>
			{#each versions as version (version.valeur)}
				{@const ecartee = fait.verite !== null && version.valeur !== fait.verite}
				<article class={{ conflit, ecartee }}>
					<p class="valeur">
						<span>{version.valeur} {fait.unite}</span>
						{#if ecartee}<small>écartée</small>{:else if fait.verite !== null}<small>retenue</small>{/if}
					</p>
					{#if version.donnee}
						<p class="trace">Déjà donnée {version.donnee} fois par une IA</p>
					{/if}
					<!-- Before the passages: the choice stays on screen without scrolling, the evidence sits right under it. -->
					{#if conflit}
						<button onclick={() => session.trancher(fait.id, version.valeur)}>
							Choisir {version.valeur} {fait.unite}
						</button>
					{/if}
					{#each version.enonces as enonce (enonce.section)}
						{@const s = session.section(enonce.section)}
						{@const [avant, cite, apres] = citer(s.texte, enonce.citation)}
						<figure>
							<blockquote>{avant}<mark>{cite}</mark>{apres}</blockquote>
							<figcaption>
								<a href={s.url} target="_blank" rel="noreferrer">{s.page} · {s.titre}</a>
								<!-- Whose page it is: the owner's page is the one to trust when two disagree. -->
								<small>{session.equipe(s.id) ?? 'sans responsable connu'}</small>
							</figcaption>
						</figure>
					{/each}
				</article>
			{/each}
		</div>

		{#if fait.verite !== null}<Reparer {session} />{/if}
	</section>
{/if}

<style>
	.statut {
		margin: 0.4rem 0 0.9rem;
	}
	.statut strong {
		margin-right: 0.3em;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	/* Undoing reads as a link at the end of its sentence: it is the way back, not the next step. */
	.annuler {
		display: inline;
		min-height: 0;
		padding: 0.3rem 0;
		font: inherit;
		text-decoration: underline 1px;
		text-underline-offset: 0.2em;
		color: var(--jaune);
		background: none;
	}
	@media (hover: hover) {
		.annuler:hover {
			color: var(--creme);
			background: none;
		}
	}
	strong.conflit {
		color: var(--rouge);
	}
	strong.desynchronise {
		color: var(--orange);
	}
	strong.accorde {
		color: var(--jaune);
	}
	.versions {
		display: grid;
		gap: 0.6rem;
	}
	/* Two values: side by side, which is the whole point of the screen. */
	@container (min-width: 24rem) {
		.versions.deux {
			grid-template-columns: 1fr 1fr;
		}
	}
	section {
		container-type: inline-size;
	}
	article {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		min-width: 0;
		padding: 0.7rem 0.75rem 0.75rem;
		background: var(--fond);
		border-top: 4px solid var(--jaune);
	}
	article.conflit {
		border-top-color: var(--rouge);
	}
	article.ecartee {
		border-top-color: var(--surface-2);
		color: var(--discret);
	}
	.valeur {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.6rem;
		margin: 0;
		font: 700 1.7rem/1.1 var(--mono);
	}
	.ecartee .valeur span {
		text-decoration: line-through;
	}
	.valeur small {
		font-size: 0.75rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--jaune);
	}
	.ecartee .valeur small {
		color: inherit;
	}
	figure {
		margin: 0;
	}
	figcaption {
		margin-top: 0.3rem;
		padding-inline-start: 0.7rem;
		font-size: 0.85rem;
	}
	figcaption small {
		display: block;
		color: var(--discret);
	}
	.ecartee mark {
		background: var(--discret);
	}
</style>
