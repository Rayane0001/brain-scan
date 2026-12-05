<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import Marque from './Marque.svelte';
	import Reparer from './Reparer.svelte';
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
	let changement = $state(false);
	let effetLe = $state('');
	let precedente = $state('');

	function decider(id: string, valeur: string) {
		session.trancher(id, valeur, undefined, {
			nature: changement ? 'changement' : 'correction',
			effetLe: changement ? effetLe || null : null,
			valeurPrecedente: changement ? precedente || null : null,
			exceptions: []
		});
	}
</script>

{#if fait}
	{@const conflit = enConflit(fait)}
	{@const etat = session.etats[fait.id]}
	<section aria-labelledby="titre-fait">
		<div class="tete">
			<h2 id="titre-fait">{fait.sujet}</h2>
			<button class="discret fermer" onclick={() => session.selectionner(null)}>Fermer</button>
		</div>

		<p class="statut">
			{#if conflit}
				<strong class="conflit"><Marque etat="conflit" /> À trancher</strong>
				{fait.enonces.length} pages, {versions.length} valeurs. L'assistant ne répond pas sur ce point tant que personne
				n'a tranché.
			{:else if fait.verite !== null}
				{#if etat === 'desynchronise'}
					<strong class="desynchronise"><Marque etat="desynchronise" /> À réparer</strong>
				{:else}
					<strong class="accorde"><Marque etat="accorde" /> Accordé</strong>
				{/if}
				Valeur en vigueur : <b>{fait.verite} {fait.unite}</b>, tranchée par {fait.tranche_par}.
			{:else}
				<strong class="accorde"><Marque etat="accorde" /> Accordé</strong>
				{fait.enonces.length > 1 ? `Les ${fait.enonces.length} pages disent la même chose.` : 'Une seule page en parle.'}
			{/if}
		</p>

		<details class="decision">
			<summary>Options de décision</summary>
			<label><input type="checkbox" bind:checked={changement} /> Changement de règle</label>
			{#if changement}
				<label>À partir du <input type="date" bind:value={effetLe} /></label>
				<label>
					Valeur précédente attestée
					<select bind:value={precedente}>
						<option value="">Non établie</option>
						{#each [...new Set(fait.enonces.map((e) => e.valeur))] as valeur (valeur)}
							<option value={valeur}>{valeur} {fait.unite}</option>
						{/each}
					</select>
				</label>
			{/if}
		</details>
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
					{#if (conflit || fait.verite !== null) && (version.valeur !== fait.verite || changement)}
						<button onclick={() => decider(fait.id, version.valeur)}>
							Trancher : {version.valeur} {fait.unite}
						</button>
					{/if}
					{#each version.enonces as enonce (enonce.section)}
						{@const s = session.section(enonce.section)}
						{@const [avant, cite, apres] = citer(s.texte, enonce.citation)}
						<figure>
							<blockquote>{avant}<mark>{cite}</mark>{apres}</blockquote>
							<figcaption><a href={s.url} target="_blank" rel="noreferrer">{s.page} · {s.titre}</a></figcaption>
						</figure>
					{/each}
				</article>
			{/each}
		</div>

		{#if session.incidentChoisi}<Reparer {session} incident={session.incidentChoisi} />{/if}
	</section>
{/if}

<style>
	.decision { margin-bottom: .6rem; }
	.decision label { display: block; margin: .4rem 0; }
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
	.ecartee mark {
		background: var(--discret);
	}
</style>
