<script lang="ts">
	import type { Snippet } from 'svelte';
	import { corpus } from '@brainscan/moteur/donnees.ts';
	import { iaServeur } from '#lib/assistant/client.ts';
	import { fournirSession } from './contexte.ts';
	import { creerSession } from './session.svelte.ts';

	// Created once per corpus: the layout keys this component on the corpus, so another corpus is another session.
	let { cerveau, ia, children }: { cerveau: string; ia: string | null; children: Snippet } = $props();
	// svelte-ignore state_referenced_locally (the layout recreates this component when the corpus changes)
	fournirSession(creerSession(corpus[cerveau], ia ? iaServeur(ia, cerveau) : undefined, cerveau));
</script>

{@render children()}
