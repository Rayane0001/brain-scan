<script lang="ts">
	import { onMount } from 'svelte';
	import { TEMPS } from './guide.ts';
	import { parcours } from './parcours.svelte.ts';
	import type { Session } from './session.svelte.ts';

	// Demo mode: the whole journey from the arrow keys, a caption per step. Made for a pitch without sound.
	// It plays on the published brain and hands back, when it ends, the brain as the visitor had it.
	let { session, onquitter }: { session: Session; onquitter: () => void } = $props();

	// svelte-ignore state_referenced_locally (the script is written once, from the data as published)
	const journee = parcours(session);
	const { etapes } = journee;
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

	onMount(() => {
		const avant = session.instantane;
		aller(0);
		return () => void fin.then(() => session.restaurer(avant));
	});
</script>

<svelte:window onkeydown={touche} />

<div class="encart ui" role="region" aria-label="Mode démo">
	<p class="temps">
		{#each TEMPS as temps (temps)}
			<span aria-current={temps === etapes[i].temps ? 'step' : undefined}>{temps}</span>
		{/each}
		<span class="compte">{i + 1} / {etapes.length}</span>
	</p>
	<p class="texte" aria-live="polite">{etapes[i].texte}</p>
	<div class="actions">
		{#if dernier}
			<!-- Watching is not doing: the tour ends by handing the brain over. -->
			<button onclick={onquitter}>À vous d'essayer</button>
		{:else}
			<button onclick={suivant}>Suivant <kbd>→</kbd></button>
		{/if}
		<button class="discret" disabled={i === 0} onclick={precedent}>Précédent <kbd>←</kbd></button>
		{#if dernier}
			<button class="discret quitter" onclick={suivant}>Recommencer <kbd>→</kbd></button>
		{:else}
			<button class="discret quitter" onclick={onquitter}>Quitter <kbd>Échap</kbd></button>
		{/if}
	</div>
</div>

<style>
	.temps {
		display: flex;
		gap: 1.1rem;
		margin: 0;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--discret);
	}
	.temps [aria-current] {
		color: var(--accord);
	}
	.compte {
		margin-left: auto;
		letter-spacing: 0.04em;
		color: var(--encre);
	}
	.texte {
		margin: 0.45rem 0 0.8rem;
		font-size: clamp(1.05rem, 2.2vw, 1.5rem);
		font-weight: 600;
		line-height: 1.3;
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
		.texte {
			margin: 0.3rem 0 0.55rem;
			font-size: 0.95rem;
		}
		kbd {
			display: none;
		}
	}
</style>
