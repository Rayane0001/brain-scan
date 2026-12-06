<script lang="ts">
	import type { Snippet } from 'svelte';

	// A secondary block of the panel, folded to its title: the panel shows what there is to act on, the rest is one tap away.
	let { id, titre, ancre, children }: { id: string; titre: string; ancre?: string; children: Snippet } = $props();
</script>

<section id={ancre} aria-labelledby={id}>
	<details>
		<summary class="etiquette" {id}>{titre}</summary>
		{@render children()}
	</details>
</section>

<style>
	summary {
		cursor: pointer;
		color: var(--discret);
	}
	details[open] > summary {
		margin-bottom: 0.6rem;
		color: var(--accord);
	}
</style>
