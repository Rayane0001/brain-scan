<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>{page.status} · Brain Scan</title></svelte:head>

<main class="ui">
	<h1>{page.status === 404 ? "Cette page n'existe pas." : "Quelque chose s'est mal passé."}</h1>
	<p>Erreur {page.status}{page.error?.message ? ` : ${page.error.message}` : ''}</p>
	<a class="bouton" href="/scan">Retour au cerveau</a>
</main>

<style>
	main {
		max-width: 40rem;
		margin: 0 auto;
		padding: 4rem 1rem;
	}
	h1 {
		margin: 0.5rem 0 1rem;
		font-size: clamp(1.8rem, 5vw, 2.6rem);
		line-height: 1.1;
	}
	p {
		margin: 0 0 1.5rem;
	}
</style>
