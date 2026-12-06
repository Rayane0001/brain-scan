<script lang="ts">
	import { expoOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import { t } from '#lib/traduire.ts';
	import type { Session } from './session.svelte.ts';

	// What a first-time visitor reads before anything else: the problem in one sentence, then two ways in.
	// It sits where the tour's caption will: starting the tour swaps one for the other.
	type Props = { session: Session; onvisite: () => void; onfermer: () => void; onparti: () => void };
	let { session, onvisite, onfermer, onparti }: Props = $props();

	// Counted in the data, not claimed: answers an AI already gave on facts the pages contradict.
	const reponses = $derived(
		session.recus.filter((r) => session.faits.some((f) => f.id === r.fait && enConflit(f))).length
	);
</script>

<div
	class="encart ui"
	role="region"
	aria-label={t('Bienvenue', 'Welcome')}
	in:fly={{ y: 16, duration: prefersReducedMotion.current ? 0 : 420, easing: expoOut }}
	{@attach () => onparti}
>
	<h2>{t("Quand les documents se contredisent, l'IA répète la mauvaise version.", 'When documents contradict each other, the AI repeats the wrong version.')}</h2>
	<p>
		{t("Brain Scan montre où, bloque l'assistant sur ces points et fait choisir la bonne valeur par un humain.", 'Brain Scan shows where, blocks the assistant on those points and has a human choose the right value.')}
		{#if reponses}
			<span>{t(`Ici, une IA a déjà répondu ${reponses} fois sur un fait que les pages contredisent.`, `Here, an AI has already answered ${reponses} times on a fact the pages contradict.`)}</span>
		{/if}
	</p>
	<!-- The problem is measured, not assumed: the figure is quoted from the paper's abstract. -->
	<p class="trace preuve">
		{t('Même Wikipédia en anglais : au moins 3,3 % de ses faits en contredisent un autre', 'Even English Wikipedia: at least 3.3% of its facts contradict another one')}
		(<a href="https://arxiv.org/abs/2509.23233" target="_blank" rel="noreferrer">{t('étude CLAIRE, EMNLP 2025', 'CLAIRE study, EMNLP 2025')}</a>).
	</p>
	<div class="actions">
		<button onclick={onvisite}>{t('Lancer la démo', 'Start the demo')}</button>
		<button class="discret" onclick={onfermer}>{t('Explorer moi-même', 'Explore on my own')}</button>
	</div>
</div>

<style>
	h2 {
		margin: 0;
		font-size: clamp(1.25rem, 2.3vw, 1.75rem);
		line-height: 1.15;
	}
	p {
		margin: 0.45rem 0 0.85rem;
		color: var(--discret);
	}
	span {
		color: var(--encre);
	}
	.preuve {
		margin: -0.45rem 0 0.85rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	@media (max-width: 760px) {
		p {
			margin: 0.3rem 0 0.6rem;
			font-size: 0.95rem;
		}
		.preuve {
			margin-top: -0.3rem;
			font-size: 0.8rem;
		}
		button {
			padding-inline: 0.6rem;
		}
	}
</style>
