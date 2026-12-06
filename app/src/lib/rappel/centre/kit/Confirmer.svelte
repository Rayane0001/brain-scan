<script lang="ts">
	import type { Snippet } from 'svelte';
	import Tiroir from './Tiroir.svelte';

	// An action that changes many things, or cannot be undone, says what it will do before doing it.
	let { ouvert = $bindable(false), titre, action, permis = true, onconfirmer, onfermer, children }: {
		ouvert?: boolean; titre: string; action: string; permis?: boolean; onconfirmer: () => void; onfermer?: () => void; children: Snippet;
	} = $props();
	$effect(() => { if (!ouvert) onfermer?.(); });
</script>

<Tiroir bind:ouvert {titre} variante="fenetre">
	{@render children()}
	{#snippet pied()}
		<button class="discret" onclick={() => (ouvert = false)}>Annuler</button>
		<button disabled={!permis} onclick={() => { onconfirmer(); ouvert = false; }}>{action}</button>
	{/snippet}
</Tiroir>
