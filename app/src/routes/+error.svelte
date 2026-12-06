<script lang="ts">
	import { page } from '$app/state';
	import { l, t } from '#lib/traduire.ts';
</script>

<svelte:head><title>{page.status} · Brain Scan</title></svelte:head>

<main class="ui">
	<h1>{page.status === 404 ? t("Cette page n'existe pas.", 'This page does not exist.') : t("Quelque chose s'est mal passé.", 'Something went wrong.')}</h1>
	<p>{t('Erreur', 'Error')} {page.status}{page.error?.message ? ` : ${page.error.message}` : ''}</p>
	<a class="bouton" href={l('/scan')}>{t('Retour au cerveau', 'Back to the brain')}</a>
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
