<script lang="ts">
	import { visible } from './visible.ts';
	import type { Session } from './session.svelte.ts';

	// The built-in assistant. It never writes a value itself: it shows what the engine returns.
	let { session }: { session: Session } = $props();

	let question = $state('');
	const exemples = $derived(session.faits.slice(0, 3).map((f) => `${f.sujet} ?`));

	function poser(q: string) {
		if (!q.trim() || session.attente) return;
		question = '';
		return session.demander(q.trim());
	}
</script>

<section aria-labelledby="titre-demander">
	<p class="etiquette" id="titre-demander">Assistant</p>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			poser(question);
		}}
	>
		<label for="question">Votre question</label>
		<div>
			<input id="question" bind:value={question} autocomplete="off" maxlength="300" />
			<button disabled={session.attente}>Demander</button>
		</div>
	</form>
	<ul class="exemples">
		{#each exemples as exemple (exemple)}
			<li><button type="button" class="discret" onclick={() => poser(exemple)}>{exemple}</button></li>
		{/each}
	</ul>
	<p class="trace">
		{#if session.modele}
			Recherche d'abord, puis {session.modele} si elle ne trouve rien. La valeur ne vient jamais du modèle.
		{:else}
			Sans modèle d'IA sur ce serveur : recherche seule.
		{/if}
	</p>

	<div aria-live="polite">
		{#if session.attente}
			<p class="attente">Le modèle cherche…</p>
		{:else if session.echange}
			{@const { fait, reponse, par, recu, panne } = session.echange}
			{#key session.echange}
				<div class="reponse" data-testid="reponse" {@attach visible('nearest')}>
					<p class="question">{session.echange.question}</p>
					{#if panne}<p role="alert">IA en panne : {panne}</p>{/if}
					{#if !fait || !reponse}
						<p>
							{panne
								? 'Je ne peux pas répondre à cette question pour le moment.'
								: 'Je ne sais pas : aucun fait du cerveau ne répond à cette question.'}
						</p>
					{:else if 'refus' in reponse}
						<p class="refus">
							<strong>Je ne réponds pas :</strong>
							{reponse.enonces.length} pages se contredisent sur ce point. Tranchez d'abord.
						</p>
					{:else}
						<p class="valeur"><strong>{reponse.valeur} {reponse.unite}</strong></p>
						<p>
							Source :
							<a href={reponse.source.url} target="_blank" rel="noreferrer">{reponse.source.page} · {reponse.source.titre}</a>
						</p>
						<p class="trace">Reçu {recu} enregistré</p>
					{/if}
					{#if fait}<p class="trace">{fait.sujet} · trouvé par {par === 'ia' ? 'le modèle' : 'la recherche'}</p>{/if}
				</div>
			{/key}
		{/if}
	</div>
</section>

<style>
	label {
		display: block;
		margin: 0.5rem 0 0.3rem;
		font-size: 0.9rem;
	}
	form div {
		display: flex;
	}
	input {
		flex: 1;
		min-width: 0;
	}
	.exemples {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.6rem;
	}
	.exemples button {
		font-weight: 400;
		font-family: inherit;
		text-align: left;
	}
	.trace {
		margin: 0.5rem 0 0;
		font-size: 0.8rem;
		opacity: 0.75;
	}
	.attente,
	.reponse {
		margin: 0.9rem 0 0;
		padding: 0.8rem 0.9rem;
		background: var(--fond);
		border-left: 4px solid var(--jaune);
	}
	.reponse:has(.refus) {
		border-left-color: var(--rouge);
	}
	.reponse p {
		margin: 0.3rem 0 0;
	}
	.reponse .question {
		margin: 0;
		font-style: italic;
		opacity: 0.8;
	}
	.refus strong {
		color: var(--rouge);
	}
	.valeur strong {
		font: 700 2rem/1.1 var(--mono);
		color: var(--jaune);
	}
</style>
