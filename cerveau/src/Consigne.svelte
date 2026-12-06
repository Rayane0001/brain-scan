<script lang="ts">
	import { traducteur } from './langue.ts';

	// The one line that says what is going on over the brain: the scan count, the isolated node, or what link mode expects next.
	// In list mode it becomes the list's header, so it never sits on top of the rows.
	type Props = { relier: boolean; premier: string | null; isole: string | null; trouves: number | null; liste: boolean; onannuler: () => void };
	let { relier, premier, isole, trouves, liste, onannuler }: Props = $props();
	const tr = traducteur();
</script>

<p class={['consigne', { mode: relier, liste }]} aria-live="polite">
	{#if relier}
		<b>{tr('Relier', 'Link')}</b>
		<span class={['pas', { fait: premier !== null }]}><i>1</i>{premier ?? tr('Cliquez un premier nœud', 'Click a first node')}</span>
		<span class={['pas', { attente: premier === null }]}><i>2</i>{tr('Cliquez le second', 'Click the second one')}</span>
		<button onclick={onannuler}>{tr('Annuler', 'Cancel')}</button>
	{:else if isole}
		{tr(`Voisins de « ${isole} »`, `Neighbours of “${isole}”`)}
		<small>{tr('Échap pour tout afficher', 'Esc to show everything')}</small>
	{:else if trouves !== null}
		Scan · <strong>{trouves}</strong> {tr(`${trouves > 1 ? 'faits' : 'fait'} en conflit`, `${trouves > 1 ? 'facts' : 'fact'} in conflict`)}
	{/if}
</p>

<style>
	/* Top left: the tools take the top right. */
	.consigne {
		position: absolute;
		top: 0.6rem;
		left: 0.9rem;
		max-width: calc(100% - 30rem);
		margin: 0;
		font: 600 0.8rem var(--police-texte);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		pointer-events: none;
	}
	.consigne.liste {
		top: 0;
		left: 0;
		box-sizing: border-box;
		width: min(24rem, 100%);
		max-width: none;
		min-height: 3rem;
		padding: 0.6rem 3.2rem 0.6rem 0.9rem;
		background: var(--fond);
		border-width: 0 0 1px;
	}
	small {
		display: block;
		font-weight: 400;
		font-size: 0.68rem;
		text-transform: none;
		letter-spacing: 0;
		opacity: 0.7;
	}
	strong {
		color: var(--conflit);
		font: 800 1.5rem var(--police-titre);
	}
	/* Link mode: the two clicks to make, the first one named once made, and a way out that needs no keyboard. */
	.mode {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.8rem;
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--accord);
		background: var(--surface);
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
		pointer-events: auto;
	}
	b {
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--accord);
	}
	.pas {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.pas i {
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border: 1px solid currentColor;
		font: 700 0.72rem var(--police-code);
	}
	.pas.fait {
		font-weight: 600;
	}
	.pas.fait i {
		border-color: var(--accord);
		background: var(--accord);
		color: var(--fond);
	}
	.pas.attente {
		opacity: 0.55;
	}
	button {
		min-height: 2rem;
		padding: 0.2rem 0.7rem;
		border: 1px solid var(--surface-2);
		background: none;
		color: var(--encre);
		font: 600 0.75rem var(--police-texte);
		cursor: pointer;
	}
	button:hover {
		border-color: var(--encre);
	}
	@media (max-width: 760px) {
		.consigne {
			top: 3rem;
			max-width: calc(100% - 1.8rem);
		}
		/* The tools keep the first line; the list's header comes under them. */
		.consigne.liste {
			top: 2.9rem;
		}
	}
	@media (pointer: coarse) {
		button {
			min-height: 2.75rem;
		}
	}
</style>
