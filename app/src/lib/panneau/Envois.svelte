<script lang="ts">
	import type { Session } from './session.svelte.ts';

	// The outbox of simulated deliveries. Nothing leaves the browser: it shows what would be sent.
	let { session }: { session: Session } = $props();
</script>

<section aria-labelledby="titre-envois">
	<h2 class="etiquette" id="titre-envois"><span>Boîte d'envoi</span> · simulée</h2>
	<p class="trace">Rien n'est réellement envoyé : voici ce qui partirait.</p>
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
		margin: 0.3rem 0 0.7rem;
	}
	li {
		margin-top: 0.5rem;
		padding: 0.6rem 0.75rem 0.7rem;
		font-size: 0.9rem;
		background: var(--fond);
	}
	strong {
		font: 700 0.8rem/1.2 var(--mono);
		color: var(--orange);
	}
	p {
		margin: 0.25rem 0 0;
	}
</style>
