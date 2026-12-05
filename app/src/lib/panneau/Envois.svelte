<script lang="ts">
	import type { Session } from './session.svelte.ts';

	// The outbox of approved notes. Nothing leaves the browser: it shows what would be sent.
	let { session }: { session: Session } = $props();
</script>

<section aria-labelledby="titre-envois">
	<p class="etiquette" id="titre-envois">Boîte d'envoi · simulée</p>
	<p class="trace">Rien n'est réellement envoyé.</p>
	<ul>
		{#each session.envois as envoi (envoi.recu.id)}
			<li>
				<strong>À {envoi.recu.destinataire}</strong>
				<p>{envoi.texte}</p>
			</li>
		{/each}
	</ul>
</section>

<style>
	.trace {
		margin: 0.3rem 0 0.6rem;
		font-size: 0.8rem;
		opacity: 0.75;
	}
	li {
		margin-top: 0.5rem;
		padding: 0.6rem 0.7rem;
		font-size: 0.85rem;
		background: var(--fond);
		border-left: 4px solid var(--orange);
	}
	p {
		margin: 0.2rem 0 0;
	}
</style>
