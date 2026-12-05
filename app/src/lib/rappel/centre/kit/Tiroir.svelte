<script lang="ts">
	import type { Snippet } from 'svelte';

	// A native modal dialog: the browser traps focus and closes on Esc; we give focus back to what opened it.
	let { ouvert = $bindable(false), titre, variante = 'tiroir', children, pied }: {
		ouvert?: boolean; titre: string; variante?: 'tiroir' | 'fenetre'; children: Snippet; pied?: Snippet;
	} = $props();
	const id = $props.id();
	let dialogue = $state<HTMLDialogElement>();
	let retour: HTMLElement | null = null;

	$effect(() => {
		if (!dialogue) return;
		if (ouvert && !dialogue.open) {
			retour = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			dialogue.showModal();
		} else if (!ouvert && dialogue.open) dialogue.close();
	});
	function ferme() {
		ouvert = false;
		retour?.focus();
	}
</script>

<dialog
	bind:this={dialogue}
	class="ui {variante}"
	aria-labelledby="{id}-titre"
	onclose={ferme}
	onclick={(e) => e.target === dialogue && dialogue?.close()}
>
	<div class="cadre">
		<header>
			<h2 id="{id}-titre">{titre}</h2>
			<button class="discret fermer" onclick={() => dialogue?.close()} aria-label="Fermer">✕</button>
		</header>
		<div class="corps">{@render children()}</div>
		{#if pied}<footer>{@render pied()}</footer>{/if}
	</div>
</dialog>

<style>
	dialog {
		padding: 0;
		color: var(--encre);
		background: var(--fond);
		border: 0;
		box-shadow: 0 0 0 1px var(--surface-2);
	}
	dialog::backdrop { background: color-mix(in srgb, var(--fond) 70%, transparent); backdrop-filter: blur(2px); }
	.tiroir { margin: 0 0 0 auto; width: min(34rem, 100vw); max-width: 100vw; height: 100dvh; max-height: 100dvh; border-left: 3px solid var(--machine); }
	.fenetre { width: min(30rem, calc(100vw - 2rem)); border-top: 3px solid var(--reparer); }
	.cadre { display: flex; flex-direction: column; height: 100%; }
	header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.9rem 1.1rem; border-bottom: 1px solid var(--surface-2); }
	h2 { margin: 0; font-size: 1.05rem; }
	.fermer { min-width: 2.75rem; padding: 0; }
	.corps { flex: 1; overflow: auto; padding: 1rem 1.1rem; }
	footer { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: flex-end; padding: 0.8rem 1.1rem; border-top: 1px solid var(--surface-2); }
	@media (max-width: 640px) {
		.tiroir { margin: auto 0 0; width: 100vw; height: auto; max-height: 88dvh; border-left: 0; border-top: 3px solid var(--machine); }
	}
	@media (prefers-reduced-motion: no-preference) {
		.tiroir[open] { animation: entre 0.18s ease-out; }
		@keyframes entre { from { translate: 2rem 0; opacity: 0; } }
	}
</style>
