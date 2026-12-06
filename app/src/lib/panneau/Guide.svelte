<script lang="ts">
	import { en, t } from '#lib/traduire.ts';
	import { guider, TEMPS } from './guide.ts';
	import type { Session } from './session.svelte.ts';

	// The next step, always on screen: the journey without the guided tour.
	// `secondaire`: the welcome is on screen and holds the main button, so this one steps back.
	let { session, secondaire = false, connecter }: { session: Session; secondaire?: boolean; connecter?: string } = $props();

	const guide = $derived(
		guider({
			faits: session.faits,
			recus: session.recus,
			approuve: session.approuve,
			choisi: session.faitChoisi,
			echange: session.echange
		}, en())
	);
	const TEMPS_EN = ['See', 'Decide', 'Repair'];

	function agir() {
		const action = guide.action;
		if (!action) return;
		if (action.faire === 'ouvrir') session.selectionner(action.fait.id);
		// The fact is known: no model needed to find it.
		else return session.demander(`${action.fait.sujet} ?`, 'visiteur', 'assistant intégré', true);
	}
</script>

<section aria-label={t('Prochaine étape', 'Next step')}>
	<ol>
		{#each TEMPS as temps, i (temps)}
			<li class={{ fait: i < guide.temps }} aria-current={i === guide.temps ? 'step' : undefined}>
				<span>{i + 1}</span>
				{t(temps, TEMPS_EN[i])}
			</li>
		{/each}
	</ol>
	<p aria-live="polite">{guide.texte}</p>
	{#if guide.action}
		<button class={{ discret: !guide.action.principale || secondaire }} disabled={session.attente} onclick={agir}>
			{guide.action.libelle}
		</button>
	{:else if guide.temps === TEMPS.length && connecter}
		<!-- The journey is over: a brain without contradiction is one an AI can be plugged into. -->
		<a class="bouton" href={connecter}>{t('Connecter votre IA', 'Connect your AI')}</a>
	{/if}
</section>

<style>
	ol {
		display: flex;
		gap: 1.1rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--discret);
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.45em;
	}
	/* The step number sits in a small block: outlined while ahead, filled when current, struck when done. */
	li span {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		letter-spacing: 0;
		box-shadow: inset 0 0 0 1px currentColor;
	}
	li[aria-current] {
		color: var(--accord);
	}
	li[aria-current] span {
		color: var(--fond);
		background: var(--accord);
		box-shadow: none;
	}
	li.fait {
		text-decoration: line-through;
	}
	p {
		margin: 0.6rem 0 0;
	}
	button,
	.bouton {
		margin-top: 0.7rem;
	}
</style>
