<script lang="ts">
	import { onMount } from 'svelte';
	import { en, t } from '#lib/traduire.ts';
	import { parcours } from './parcours.svelte.ts';
	import Sortie from './Sortie.svelte';
	import { comportement } from './visible.ts';
	import type { Session } from './session.svelte.ts';

	// Demo mode: the whole journey from the arrow keys, one short caption per step. Made for a pitch without sound.
	// It plays on the published brain and hands back, when it ends, the brain as the visitor had it.
	let { session, onquitter }: { session: Session; onquitter: () => void } = $props();

	// svelte-ignore state_referenced_locally (the script is written once, from the data as published)
	const journee = parcours(session, en());
	const { etapes, bilan } = journee;
	const i = $derived(journee.i);
	const dernier = $derived(i === etapes.length - 1);

	// The last step asked for: the visitor's brain comes back only once it has finished playing.
	let fin = Promise.resolve();
	const aller = (n: number) => (fin = journee.aller(n));
	const suivant = () => aller(dernier ? 0 : i + 1);
	const precedent = () => i > 0 && aller(i - 1);

	function touche(e: KeyboardEvent) {
		// Typing a question or choosing in a list must not drive the demo.
		if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
		// PageDown and PageUp: what a presenter's remote sends.
		if (e.key === 'ArrowRight' || e.key === 'PageDown') {
			e.preventDefault();
			suivant();
		}
		if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
			e.preventDefault();
			precedent();
		}
		if (e.key === 'Escape') onquitter();
	}

	// A repair step shows its proof (the corrected pages, then the people recalled) where the panel would go back to its top.
	// Centred on the heading: on a phone the panel is too short to show the whole repair block.
	const PREUVES: Partial<Record<(typeof etapes)[number]['temps'], string>> = { Corriger: '.reparer .pages', Rappeler: '.reparer .personnes' };
	$effect(() => {
		const preuve = PREUVES[etapes[i].temps];
		if (!preuve) return;
		const id = setTimeout(() => document.querySelector(preuve)?.scrollIntoView({ block: 'center', behavior: comportement() }), 300);
		return () => clearTimeout(id);
	});

	onMount(() => {
		const avant = session.instantane;
		aller(0);
		return () => void fin.then(() => session.restaurer(avant));
	});
</script>

<svelte:window onkeydown={touche} />

<div class="encart ui" role="region" aria-label={t('Mode démo', 'Demo mode')}>
	<div class="recit">
		<p class="temps">
			<span class="nom">{etapes[i].nom}</span>
			<span class="fil" aria-hidden="true">{#each etapes as etape, k (etape.temps)}<i class={{ fait: k <= i }}></i>{/each}</span>
			<span class="compte">{i + 1} / {etapes.length}</span>
		</p>
		<p class="texte" aria-live="polite">{etapes[i].texte}</p>
		{#if dernier}
			<!-- The ending, counted: what the six steps changed in this brain. -->
			<p class="bilan">
				{t(
					`${bilan.conflits} contradictions au départ, ${bilan.conflits - 1} maintenant. Le cerveau revient comme il était : à vous de choisir.`,
					`${bilan.conflits} contradictions at the start, ${bilan.conflits - 1} now. The brain goes back to how it was: your turn to choose.`
				)}
			</p>
		{/if}
		<div class="actions">
			{#if dernier}
				<!-- Watching is not doing: the tour ends by handing the brain over. -->
				<button onclick={onquitter}>{t("À vous d'essayer", 'Your turn to try')}</button>
			{:else}
				<button onclick={suivant}>{t('Suivant', 'Next')} <kbd>→</kbd></button>
			{/if}
			<button class="discret" disabled={i === 0} onclick={precedent}>{t('Précédent', 'Previous')} <kbd>←</kbd></button>
			{#if dernier}
				<button class="discret quitter" onclick={suivant}>{t('Recommencer', 'Start again')} <kbd>→</kbd></button>
			{:else}
				<!-- Never a trap: the way out says what it does. -->
				<button class="discret quitter" onclick={onquitter}>{t('Passer la démo', 'Skip the demo')} <kbd>{t('Échap', 'Esc')}</kbd></button>
			{/if}
		</div>
	</div>
	<Sortie {journee} />
</div>

<style>
	/* Two halves: what the step says, and what it produces. Side by side when the brain's column has the room, stacked otherwise. */
	.encart {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 2rem;
	}
	.recit {
		flex: 1 1 27rem;
		min-width: 0;
	}
	.encart > :global(.sortie) {
		flex: 1 1 15rem;
		max-width: 24rem;
	}
	.temps {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin: 0;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.nom {
		color: var(--accord);
	}
	.fil {
		flex: 1;
		display: flex;
		gap: 0.25rem;
	}
	.fil i {
		flex: 1;
		height: 3px;
		background: var(--surface-2);
	}
	.fil i.fait {
		background: var(--accord);
	}
	.compte {
		letter-spacing: 0.04em;
		color: var(--encre);
	}
	/* Two lines kept for the caption, so the band and the brain above it hold still from one step to the next. */
	.texte {
		min-height: 2.6em;
		margin: 0.6rem 0 0.9rem;
		font-size: clamp(1.15rem, 1.9vw, 1.6rem);
		font-weight: 600;
		line-height: 1.3;
	}
	.bilan {
		margin: -0.5rem 0 0.9rem;
		font-size: 0.9rem;
		color: var(--discret);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.quitter {
		margin-left: auto;
	}
	@media (max-width: 760px) {
		/* One column, in reading order: the caption, what it produces, then the buttons. */
		.encart {
			flex-direction: column;
			align-items: stretch;
			gap: 0;
		}
		.recit {
			display: contents;
		}
		.encart > :global(.sortie) {
			flex: none;
			max-width: none;
		}
		.actions {
			order: 1;
			margin-top: 0.55rem;
		}
		button {
			padding-inline: 0.7rem;
		}
		.texte {
			min-height: 0;
			margin: 0.3rem 0 0.5rem;
			font-size: 0.95rem;
		}
		.bilan {
			margin: -0.3rem 0 0.5rem;
			font-size: 0.8rem;
		}
		kbd {
			display: none;
		}
	}
</style>
