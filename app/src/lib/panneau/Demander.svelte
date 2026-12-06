<script lang="ts">
	import { nommer } from '#lib/assistant/reparation.ts';
	import { enumerer } from '#lib/responsables.ts';
	import { l, t } from '#lib/traduire.ts';
	import Marque from './Marque.svelte';
	import { visible } from './visible.ts';
	import { vraieQuestion, type Session } from './session.svelte.ts';

	// The built-in assistant. It never writes a value itself: it shows what the engine returns.
	// `lecture`: the tour asks the questions itself; only the answer shows.
	let { session, lecture = false }: { session: Session; lecture?: boolean } = $props();

	let question = $state('');
	const exemple = $derived(session.faits[0] ? `${session.faits[0].sujet} ?` : null);

	function poser(q: string) {
		if (!q.trim() || session.attente) return;
		question = '';
		return session.demander(q.trim());
	}
</script>

<section aria-label="Assistant" hidden={lecture && !session.echange && !session.attente}>
	{#if !lecture}
	<form
		onsubmit={(e) => {
			e.preventDefault();
			poser(question);
		}}
	>
		<label class="etiquette" for="question">{t("Votre question à l'assistant", 'Your question to the assistant')}</label>
		<div class="champ">
			<input id="question" bind:value={question} autocomplete="off" enterkeyhint="send" maxlength="300" />
			<button class={{ discret: !question.trim() }} disabled={session.attente}>{t('Demander', 'Ask')}</button>
		</div>
	</form>
	{#if exemple && !session.echange && !session.attente && !session.selection}
		<!-- Shown while nothing else is going on: a ready-made question, so trying the assistant takes one tap. -->
		<p class="exemple">
			{t('Essayez :', 'Try:')}
			<button type="button" onclick={() => poser(exemple)}>{exemple}</button>
		</p>
	{/if}
	{/if}

	<div aria-live="polite">
		{#if session.attente}
			<p class="reponse attente">{t('Le modèle cherche…', 'The model is searching…')}</p>
		{:else if session.echange}
			{@const { fait, reponse, par, jetons, recu, panne, autres } = session.echange}
			{@const equipes = fait ? session.responsables(fait) : []}
			{@const refus = !!reponse && 'refus' in reponse}
			{#key session.echange}
				<div class={['reponse', { refus, vide: !fait }]} data-testid="reponse" {@attach visible('nearest')}>
					<p class="question">« {session.echange.question} »</p>
					{#if panne}<p role="alert">{t('IA en panne :', 'AI unavailable:')} {panne}</p>{/if}
					{#if !fait || !reponse}
						<p>
							{panne
								? t('Je ne peux pas répondre à cette question pour le moment.', 'I cannot answer this question right now.')
								: t('Je ne sais pas : aucun fait du cerveau ne répond à cette question.', 'I do not know: no fact in the brain answers this question.')}
						</p>
						{#if !panne && vraieQuestion(session.echange.question)}<p class="trace">{t('Question notée : elle manque à la documentation.', 'Question noted: the documentation lacks it.')}</p>{/if}
						{#if !panne && session.faits.length}
							<!-- A miss is not a dead end: what the brain does know, one tap away. -->
							<p>{t('Ce que le cerveau sait :', 'What the brain knows:')}</p>
							<ul class="exemple">
								{#each session.faits.slice(0, 3) as f (f.id)}
									<li><button type="button" onclick={() => poser(`${f.sujet} ?`)}>{f.sujet} ?</button></li>
								{/each}
							</ul>
						{/if}
					{:else if 'refus' in reponse}
						<p class="trace">{fait.sujet}</p>
						<p>
							<strong><Marque etat="conflit" /> {t('Je ne réponds pas :', 'I am not answering:')}</strong>
							{reponse.enonces.length} {t('pages se contredisent.', 'pages contradict each other.')}
						</p>
						{#if equipes.length}<p>{t('À choisir par :', 'To be chosen by:')} {enumerer(equipes, t('et', 'and'))}.</p>{/if}
					{:else}
						<!-- Which fact was found: a vague question, or one naming an article, gets an answer that says what it is about. -->
						<p class="trace">{fait.sujet}</p>
						<p class="valeur"><strong>{reponse.valeur} {reponse.unite}</strong></p>
						<p>
							{t('Source :', 'Source:')}
							<a href={l(reponse.source.url)} target="_blank" rel="noreferrer">{nommer(reponse.source)}</a>
						</p>
						{#if session.signale(fait.id)}
							<p class="signalee">{t(`Réponse signalée, à vérifier${equipes.length ? ` par : ${enumerer(equipes)}` : ''}.`, `Answer flagged, to be checked${equipes.length ? ` by: ${enumerer(equipes, 'and')}` : ''}.`)}</p>
						{/if}
					{/if}
					{#if fait}
						<p class="trace">
							{par === 'ia'
								? t(`Fait trouvé par le modèle · ${jetons} tokens`, `Fact found by the model · ${jetons} tokens`)
								: t('Fait trouvé par la recherche, sans modèle · 0 token', 'Fact found by search, without a model · 0 tokens')}{recu
								? t(' · Réponse gardée : si cette valeur change, la personne sera prévenue.', ' · Answer kept: if this value changes, the person will be notified.')
								: ''}
						</p>
						{#if reponse && 'valeur' in reponse && !session.signale(fait.id)}
							<button class="lien" onclick={() => session.signaler()}>{t('Signaler cette réponse', 'Flag this answer')}</button>
						{/if}
						{#if autres.length}
							<!-- The article named in the question states more than one fact: the others, one tap away. -->
							<p>{t('Cet article énonce aussi :', 'This article also states:')}</p>
							<ul class="exemple">
								{#each autres as f (f.id)}
									<li><button type="button" onclick={() => poser(`${f.sujet} ?`)}>{f.sujet} ?</button></li>
								{/each}
							</ul>
						{/if}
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
	.exemple {
		margin: 0.5rem 0 0;
		font-size: 0.9rem;
	}
	/* A question to try reads as a link inside its sentence. */
	.exemple button {
		display: inline;
		min-height: 0;
		padding: 0.3rem 0;
		font: inherit;
		text-align: left;
		text-decoration: underline 1px;
		text-underline-offset: 0.2em;
		color: var(--accord);
		background: none;
		user-select: text;
	}
	@media (hover: hover) {
		.exemple button:hover {
			color: var(--encre);
			background: none;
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
	.signalee {
		color: var(--reparer);
	}
	.valeur strong {
		font: 700 2rem/1.1 var(--mono);
		color: var(--accord);
	}
</style>
