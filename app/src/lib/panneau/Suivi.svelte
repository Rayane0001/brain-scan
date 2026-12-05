<script lang="ts">
	import { jour } from '#lib/assistant/reparation.ts';
	import type { Session } from './session.svelte.ts';

	// What the assistant's own use brings back: answers people flagged, and questions no page answers.
	// Both are work for humans; neither changes a value.
	let { session }: { session: Session } = $props();

	const signalees = $derived(
		session.suivi.signalements.map((s) => {
			const fait = session.faits.find((f) => f.id === s.fait);
			return { ...s, sujet: fait?.sujet ?? s.fait, unite: fait?.unite ?? '' };
		})
	);
	const questions = $derived(session.suivi.sansReponse);
</script>

<section id="suivi" aria-labelledby="titre-suivi">
	<h2 class="etiquette" id="titre-suivi">Remonté par l'assistant</h2>

	{#if signalees.length}
		<h3>Réponses signalées · {signalees.length}</h3>
		<ul>
			{#each signalees as s (s.fait)}
				<li>
					<button class="ligne" onclick={() => session.selectionner(s.fait)}>
						<span>{s.sujet}</span>
						<small>{s.valeur} {s.unite} · le {jour(s.date)}</small>
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	{#if questions.length}
		<h3>Questions sans réponse · {questions.length}</h3>
		<p class="trace">Aucune page n'y répond : c'est ce qui manque à la documentation.</p>
		<ul>
			{#each questions as q (q.question)}
				<li class="question">
					<span>« {q.question} »{q.fois > 1 ? ` · posée ${q.fois} fois` : ''}</span>
					<button class="discret fermer" aria-label="Retirer la question « {q.question} »" onclick={() => session.oublierQuestion(q.question)}>
						Retirer
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	h3:not(.etiquette) {
		margin-top: 0.9rem;
	}
	.trace {
		margin-top: 0.2rem;
	}
	ul {
		margin-top: 0.4rem;
	}
	li {
		border-top: 1px solid var(--surface-2);
	}
	.ligne {
		width: 100%;
		justify-content: flex-start;
		gap: 0.7rem;
		padding: 0.6rem 0.4rem;
		font: inherit;
		text-align: left;
		color: var(--encre);
		background: transparent;
	}
	span {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	small {
		font: 600 0.75rem/1.2 var(--mono);
		white-space: nowrap;
		color: var(--reparer);
	}
	.question {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.45rem 0.4rem;
	}
	@media (hover: hover) {
		.ligne:hover {
			color: var(--encre);
			background: var(--fond);
		}
	}
</style>
