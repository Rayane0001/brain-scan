<script lang="ts">
	import type { Session } from './session.svelte';

	// The built-in assistant. It never writes a value itself: it shows what the engine returns.
	let { session }: { session: Session } = $props();

	let question = $state('');
	const exemples = $derived(session.faits.slice(0, 3).map((f) => `${f.sujet} ?`));

	function poser(q: string) {
		if (!q.trim()) return;
		session.demander(q.trim());
		question = '';
	}
</script>

<section aria-labelledby="titre-demander">
	<h2 id="titre-demander">Demander</h2>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			poser(question);
		}}
	>
		<label for="question">Votre question</label>
		<input id="question" bind:value={question} autocomplete="off" />
		<button>Demander</button>
	</form>
	<ul>
		{#each exemples as exemple (exemple)}
			<li><button type="button" onclick={() => poser(exemple)}>{exemple}</button></li>
		{/each}
	</ul>

	{#if session.echange}
		{@const { fait, reponse } = session.echange}
		<div aria-live="polite" data-testid="reponse">
			<p><em>{session.echange.question}</em></p>
			{#if !fait || !reponse}
				<p>Je ne sais pas. Je transmets la question à un humain.</p>
			{:else if 'refus' in reponse}
				<p>
					Je ne réponds pas : {reponse.enonces.length} pages se contredisent sur ce point. Tranchez d'abord.
				</p>
			{:else}
				<p><strong>{reponse.valeur} {reponse.unite}</strong></p>
				<p>
					Source : <a href={reponse.source.url} target="_blank" rel="noreferrer">{reponse.source.page}</a>
					· reçu enregistré
				</p>
			{/if}
		</div>
	{/if}
</section>

<style>
	form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		align-items: center;
	}
	input {
		flex: 1;
		min-width: 10rem;
	}
	ul {
		list-style: none;
		padding: 0;
	}
	a {
		color: var(--jaune);
	}
</style>
