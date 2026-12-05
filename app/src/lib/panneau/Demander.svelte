<script lang="ts">
	import Marque from './Marque.svelte';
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

<section aria-label="Assistant">
	<form
		onsubmit={(e) => {
			e.preventDefault();
			poser(question);
		}}
	>
		<label class="etiquette" for="question">Votre question à l'assistant</label>
		<div class="champ">
			<input id="question" bind:value={question} autocomplete="off" enterkeyhint="send" maxlength="300" />
			<button disabled={session.attente}>Demander</button>
		</div>
	</form>
	<p class="trace">
		{#if session.modele}
			Recherche d'abord, puis {session.modele} si elle ne trouve rien. La valeur ne vient jamais du modèle.
		{:else}
			Sans modèle d'IA sur ce serveur : recherche seule.
		{/if}
	</p>

	{#if !session.echange && !session.attente && !session.selection}
		<!-- Shown while nothing else is going on: ready-made questions, so trying the assistant takes one tap. -->
		<ul class="exemples" aria-label="Questions préparées">
			{#each exemples as exemple (exemple)}
				<li><button type="button" class="discret" onclick={() => poser(exemple)}>{exemple}</button></li>
			{/each}
		</ul>
	{/if}

	<div aria-live="polite">
		{#if session.attente}
			<p class="reponse attente">Le modèle cherche…</p>
		{:else if session.echange}
			{@const { fait, reponse, par, recu, panne } = session.echange}
			{@const refus = !!reponse && 'refus' in reponse}
			{#key session.echange}
				<div class={['reponse', { refus, vide: !fait }]} data-testid="reponse" {@attach visible('nearest')}>
					<p class="question">« {session.echange.question} »</p>
					{#if panne}<p role="alert">IA en panne : {panne}</p>{/if}
					{#if !fait || !reponse}
						<p>
							{panne
								? 'Je ne peux pas répondre à cette question pour le moment.'
								: 'Je ne sais pas : aucun fait du cerveau ne répond à cette question.'}
						</p>
					{:else if 'refus' in reponse}
						<p>
							<strong><Marque etat="conflit" /> Je ne réponds pas :</strong>
							{reponse.enonces.length} pages se contredisent sur ce point. Choisissez d'abord la bonne valeur.
						</p>
					{:else}
						<p class="valeur"><strong>{reponse.valeur} {reponse.unite}</strong></p>
						<p>
							Source :
							<a href={reponse.source.url} target="_blank" rel="noreferrer">{reponse.source.page} · {reponse.source.titre}</a>
						</p>
					{/if}
					{#if fait}
						<p class="trace">
							Trouvé par {par === 'ia' ? 'le modèle' : 'la recherche'}{recu ? ` · Reçu ${recu} enregistré` : ''}
						</p>
					{/if}
				</div>
			{/key}
		{/if}
	</div>
</section>

<style>
	label {
		margin-bottom: 0.5rem;
	}
	.trace {
		margin-top: 0.5rem;
	}
	.exemples {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.7rem;
	}
	.exemples button {
		min-height: 2.25rem;
		padding-block: 0.35rem;
		font: 400 0.85rem/1.3 system-ui, sans-serif;
		text-align: left;
	}
	/* Fingers need the full target; a mouse can do with less. */
	@media (pointer: coarse) {
		.exemples button {
			min-height: 2.75rem;
		}
	}
	.reponse {
		margin: 0.8rem 0 0;
		padding: 0.7rem 0.9rem 0.8rem;
		background: var(--fond);
		border-top: 4px solid var(--accord);
		scroll-margin-top: 4.9rem;
	}
	.reponse.refus {
		border-top-color: var(--conflit);
	}
	.reponse.vide,
	.reponse.attente {
		border-top-color: var(--surface-2);
	}
	.attente {
		animation: attente 1.2s ease-in-out infinite alternate;
	}
	@keyframes attente {
		to {
			border-top-color: var(--machine);
		}
	}
	.reponse p {
		margin: 0.35rem 0 0;
	}
	.reponse .question {
		margin: 0;
		color: var(--discret);
	}
	.refus strong {
		color: var(--conflit);
	}
	.valeur strong {
		font: 700 2rem/1.1 var(--mono);
		color: var(--accord);
	}
</style>
