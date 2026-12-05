<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { creerSession } from '#lib/panneau/session.svelte.ts';

	// The only wiring in the app: the brain and the panel share one session and nothing else.
	const session = creerSession(donnees);
</script>

<svelte:head><title>Brain Scan</title></svelte:head>

<main>
	<header>
		<h1>Brain Scan</h1>
		<p>Où votre entreprise se contredit, et ce qu'il faut réparer.</p>
	</header>
	<div class="cerveau">
		<Cerveau
			noeuds={session.donnees.noeuds}
			liens={session.donnees.liens}
			etats={session.etats}
			selection={session.selection}
			chemin={session.chemin}
			onde={session.onde}
			onselect={session.selectionner}
		/>
	</div>
	<Panneau {session} />
</main>

<style>
	main {
		display: grid;
		grid-template: auto 1fr / 1fr minmax(20rem, 28rem);
		height: 100dvh;
	}
	header {
		grid-column: 1 / -1;
		padding: 0.6rem 1rem;
	}
	h1 {
		margin: 0;
		color: var(--jaune);
	}
	header p {
		margin: 0;
	}
	.cerveau {
		min-height: 0;
	}
	@media (max-width: 760px) {
		main {
			grid-template: auto 55vh auto / 1fr;
			height: auto;
		}
	}
</style>
