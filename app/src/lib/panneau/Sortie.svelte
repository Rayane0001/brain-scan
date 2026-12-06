<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import { t } from '#lib/traduire.ts';
	import type { parcours } from './parcours.svelte.ts';

	// What a step of the tour produces, drawn next to its caption: the figures, the choice, the corrected pages,
	// the people warned, the sourced answer. Every value comes from the journey's own data; the caption says the same in words.
	type Journee = ReturnType<typeof parcours>;
	let { journee }: { journee: Journee } = $props();

	const { bilan, question, valeur } = $derived(journee);
	const avecUnite = (v: string) => `${v}\u00a0${bilan.unite}`.trim();
	// Lists keep to three rows: the band never changes height between two steps.
	const MAX = 3;
	const reste = (n: number) => (n > MAX ? t(`et ${n - MAX} de plus`, `and ${n - MAX} more`) : '');
</script>

<!-- Remounted at each step: its parts come in one after the other. -->
{#key journee.i}
	<div class={['sortie', { long: bilan.valeurs.some((v) => v.length > 8) }]} aria-hidden="true">
		{#if journee.i === 0}
			<p class="chiffres">
				<span><b>{bilan.pages}</b>{t('pages lues', 'pages read')}</span>
				<span class="conflit"><b>{bilan.conflits}</b>{bilan.conflits > 1 ? 'contradictions' : 'contradiction'}</span>
			</p>
		{:else if journee.i === 1}
			<p class="bulle">{question}</p>
			<p class="valeurs conflit">
				{#each bilan.valeurs as v, k (v)}{#if k}<i>≠</i>{/if}<b>{avecUnite(v)}</b>{/each}
			</p>
			<p class="verdict conflit"><Forme etat="conflit" /> {t('Pas de réponse', 'No answer')}</p>
		{:else if journee.i === 2}
			<p class="tuiles">
				{#each bilan.valeurs as v (v)}
					<span class={v === valeur ? 'retenue' : 'ecartee'}><b>{avecUnite(v)}</b>{v === valeur ? t('Retenue', 'Kept') : t('Écartée', 'Dismissed')}</span>
				{/each}
			</p>
		{:else if journee.i === 3}
			<ul>
				{#each bilan.corrigees.slice(0, MAX) as c (c.page)}
					<li><span>{c.page}</span><span class="diff"><s>{c.valeur}</s><b>{avecUnite(valeur)}</b></span></li>
				{/each}
			</ul>
			<p class="reste">{reste(bilan.corrigees.length)}</p>
		{:else if journee.i === 4}
			{#if bilan.prevenus.length}
				<ul>
					{#each bilan.prevenus.slice(0, MAX) as nom (nom)}
						<li><span>{nom}</span><span class="envoye"><Forme etat="accorde" /> {t('correctif envoyé', 'fix sent')}</span></li>
					{/each}
				</ul>
				<p class="reste">{reste(bilan.prevenus.length)}</p>
			{:else}
				<p class="verdict"><Forme etat="accorde" /> {t('Personne à prévenir', 'Nobody to notify')}</p>
			{/if}
		{:else}
			<p class="bulle">{question}</p>
			<p class="valeurs accord"><b>{avecUnite(valeur)}</b></p>
			<p class="verdict"><Forme etat="accorde" /> {t('Source :', 'Source:')} {bilan.source}</p>
		{/if}
	</div>
{/key}

<style>
	.sortie {
		display: grid;
		align-content: center;
		gap: 0.45rem;
		box-sizing: border-box;
		height: 9.5rem;
		padding: 0.8rem 1rem;
		overflow: hidden;
		background: var(--surface);
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.sortie > :global(*) {
		margin: 0;
		animation: entrer 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.sortie > :global(:nth-child(2)) {
		animation-delay: 0.25s;
	}
	.sortie > :global(:nth-child(3)) {
		animation-delay: 0.5s;
	}
	@keyframes entrer {
		from {
			opacity: 0;
			translate: 0 0.5rem;
		}
	}
	b {
		font: 700 2rem/1 var(--mono);
		letter-spacing: -0.02em;
	}
	.long b {
		font-size: 1.05rem;
		line-height: 1.2;
		letter-spacing: 0;
	}
	.conflit {
		color: var(--conflit);
	}
	.accord {
		color: var(--accord);
	}
	.chiffres {
		display: flex;
		gap: 1.75rem;
	}
	.chiffres span {
		display: grid;
		gap: 0.3rem;
		font-size: 0.85rem;
	}
	.chiffres b {
		font-size: 3.25rem;
	}
	.bulle {
		justify-self: start;
		max-width: 100%;
		padding: 0.25rem 0.6rem;
		overflow: hidden;
		font-size: 0.85rem;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--discret);
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.valeurs {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.7rem;
	}
	.valeurs i {
		font: 700 1.25rem var(--mono);
		font-style: normal;
		color: var(--discret);
	}
	.verdict {
		font-size: 0.9rem;
		font-weight: 600;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.tuiles {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.tuiles span {
		display: grid;
		gap: 0.35rem;
		padding: 0.6rem 0.7rem;
		font: 700 0.72rem var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.tuiles b {
		overflow-wrap: anywhere;
		text-transform: none;
	}
	/* The choice lands after the two values have been seen side by side. */
	.retenue {
		color: var(--accord);
		animation: retenir 0.3s 0.7s both;
	}
	.ecartee {
		color: var(--discret);
	}
	.ecartee b {
		text-decoration: line-through;
	}
	@keyframes retenir {
		from {
			color: var(--encre);
		}
		to {
			box-shadow: inset 0 0 0 2px var(--accord);
		}
	}
	ul {
		display: grid;
		gap: 0.35rem;
		padding: 0;
		list-style: none;
		font-size: 0.85rem;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.8rem;
		animation: entrer 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	li:nth-child(2) {
		animation-delay: 0.2s;
	}
	li:nth-child(3) {
		animation-delay: 0.4s;
	}
	li > span:first-child {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	li > span:last-child {
		flex: none;
	}
	li b {
		font-size: 0.9rem;
		line-height: inherit;
		color: var(--accord);
	}
	.diff s {
		margin-right: 0.5rem;
		color: var(--discret);
	}
	.long .diff s {
		display: none;
	}
	.envoye {
		color: var(--accord);
	}
	.reste {
		font-size: 0.8rem;
		color: var(--discret);
	}
	.reste:empty {
		display: none;
	}
	@media (max-width: 760px) {
		.sortie {
			height: 6.5rem;
			padding: 0.5rem 0.7rem;
			gap: 0.25rem;
		}
		b {
			font-size: 1.5rem;
		}
		.chiffres b {
			font-size: 2.25rem;
		}
		.tuiles span {
			padding: 0.4rem 0.6rem;
		}
		ul {
			gap: 0.15rem;
			font-size: 0.8rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sortie > :global(*),
		li,
		.retenue {
			animation-duration: 0s;
			animation-delay: 0s;
		}
	}
</style>
