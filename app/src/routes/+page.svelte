<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau.svelte';
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { page } from '$app/state';
	import { iaServeur } from '#lib/assistant/client.ts';
	import Demo from '#lib/panneau/Demo.svelte';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { creerSession } from '#lib/panneau/session.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The only wiring in the app: the brain and the panel share one session and nothing else.
	// svelte-ignore state_referenced_locally (whether a model is connected does not change during a visit)
	const session = creerSession(donnees, data.ia ? iaServeur(data.ia) : undefined);

	let demo = $state(page.url.searchParams.has('demo'));
</script>

<svelte:head><title>Brain Scan</title></svelte:head>

<main>
	<header>
		<div>
			<h1>Brain Scan</h1>
			<p>Où votre entreprise se contredit, et ce qu'il faut réparer.</p>
		</div>
		<button aria-pressed={demo} onclick={() => (demo = !demo)}>Mode démo</button>
	</header>
	<div class="cerveau">
		<Cerveau
			noeuds={session.noeuds}
			liens={session.liens}
			etats={session.etats}
			selection={session.selection}
			chemin={session.chemin}
			onde={session.onde}
			onselect={session.selectionner}
			onlien={session.lier}
		/>
		{#if demo}<Demo {session} onquitter={() => (demo = false)} />{/if}
	</div>
	<Panneau {session} />
</main>

<style>
	main {
		display: grid;
		grid-template: auto 1fr / 1fr minmax(20rem, 30rem);
		height: 100dvh;
	}
	header {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.6rem 1rem;
		border-bottom: 1px solid var(--surface-2);
	}
	h1 {
		margin: 0;
		font-size: 1.5rem;
		line-height: 1.1;
		color: var(--jaune);
	}
	header p {
		margin: 0;
		font-size: 0.9rem;
	}
	header button {
		min-height: 2.75rem;
		padding: 0.5rem 0.9rem;
		font: 700 0.85rem/1.2 ui-monospace, 'Cascadia Mono', Consolas, monospace;
		color: var(--creme);
		background: transparent;
		border: 0;
		box-shadow: inset 0 0 0 1px var(--surface-2);
		cursor: pointer;
	}
	header button[aria-pressed='true'] {
		color: var(--fond);
		background: var(--jaune);
	}
	.cerveau {
		position: relative;
		min-height: 0;
	}
	@media (max-width: 760px) {
		main {
			grid-template: auto 55vh auto / 1fr;
			height: auto;
		}
	}
</style>
