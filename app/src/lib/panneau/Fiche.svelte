<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import Reparer from './Reparer.svelte';
	import type { Session } from './session.svelte.ts';

	// Decide: what each page says about one fact, one column per value, then the repair.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const versions = $derived(
		fait
			? [...new Set(fait.enonces.map((e) => e.valeur))].map((valeur) => ({
					valeur,
					enonces: fait.enonces.filter((e) => e.valeur === valeur)
				}))
			: []
	);

	function couper(texte: string, citation: string) {
		const i = texte.indexOf(citation);
		return i < 0 ? [texte, '', ''] : [texte.slice(0, i), citation, texte.slice(i + citation.length)];
	}
</script>

{#if fait}
	{@const conflit = enConflit(fait)}
	<section aria-labelledby="titre-fait">
		<p class="etiquette" class:conflit>{conflit ? 'À trancher' : fait.verite !== null ? 'Tranché' : 'Pages accordées'}</p>
		<h2 id="titre-fait">{fait.sujet}</h2>

		{#if conflit}
			<p class="alerte">
				{fait.enonces.length} pages, {versions.length} valeurs. L'assistant ne répond pas sur ce point tant que personne
				n'a tranché.
			</p>
		{:else if fait.verite !== null}
			<p>Valeur en vigueur : <strong>{fait.verite} {fait.unite}</strong>, tranchée par {fait.tranche_par}.</p>
		{/if}

		<div class="versions" class:deux={versions.length === 2}>
			{#each versions as version (version.valeur)}
				{@const ecartee = fait.verite !== null && version.valeur !== fait.verite}
				<article class:ecartee>
					<p class="valeur">
						{version.valeur}
						{fait.unite}
						{#if ecartee}<span>écartée</span>{:else if fait.verite !== null}<span>retenue</span>{/if}
					</p>
					{#each version.enonces as enonce (enonce.section)}
						{@const s = session.section(enonce.section)}
						{@const [avant, cite, apres] = couper(s.texte, enonce.citation)}
						<blockquote>{avant}<mark>{cite}</mark>{apres}</blockquote>
						<a href={s.url} target="_blank" rel="noreferrer">{s.page} · {s.titre}</a>
					{/each}
					{#if conflit}
						<button onclick={() => session.trancher(fait.id, version.valeur)}>
							Trancher : {version.valeur} {fait.unite}
						</button>
					{/if}
				</article>
			{/each}
		</div>

		{#if fait.verite !== null}<Reparer {session} />{/if}
	</section>
{/if}

<style>
	.etiquette.conflit {
		color: var(--rouge);
	}
	.alerte {
		margin: 0 0 0.8rem;
		padding-left: 0.6rem;
		border-left: 4px solid var(--rouge);
	}
	.versions {
		display: grid;
		gap: 0.6rem;
	}
	/* Two values: side by side, which is the whole point of the screen. */
	@media (min-width: 420px) {
		.versions.deux {
			grid-template-columns: 1fr 1fr;
		}
	}
	article {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		padding: 0.7rem;
		background: var(--fond);
		border-top: 4px solid var(--jaune);
	}
	article.ecartee {
		border-top-color: var(--surface-2);
	}
	article.ecartee blockquote {
		opacity: 0.6;
	}
	.valeur {
		margin: 0;
		font: 700 1.7rem/1.1 var(--mono);
	}
	.ecartee .valeur {
		text-decoration: line-through;
	}
	.valeur span {
		display: block;
		font-size: 0.7rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		text-decoration: none;
		color: var(--jaune);
	}
	.ecartee .valeur span {
		color: var(--creme);
	}
	blockquote {
		margin: 0;
		font-size: 0.85rem;
	}
	a {
		font-size: 0.8rem;
	}
	button {
		margin-top: auto;
	}
</style>
