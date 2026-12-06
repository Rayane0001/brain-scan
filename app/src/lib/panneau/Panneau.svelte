<script lang="ts">
	import { tick } from 'svelte';
	import { expoOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import Agent from './Agent.svelte';
	import Ajouter from './Ajouter.svelte';
	import Demander from './Demander.svelte';
	import Envois from './Envois.svelte';
	import Faits from './Faits.svelte';
	import Fiche from './Fiche.svelte';
	import Guide from './Guide.svelte';
	import Journal from './Journal.svelte';
	import Marque from './Marque.svelte';
	import Noeud from './Noeud.svelte';
	import Sauvegarde from './Sauvegarde.svelte';
	import Suivi from './Suivi.svelte';
	import { t } from '#lib/traduire.ts';
	import { comportement } from './visible.ts';
	import type { Session } from './session.svelte.ts';

	// `connecter`: where to plug an AI into this brain; a pasted brain lives in the tab only and has none.
	// `demo`: the tour is playing. Its caption guides, so the panel keeps only what the step shows.
	let { session, accueil = false, persister = false, corpus, laboAutorise = false, connecter, demo = false }: { session: Session; accueil?: boolean; persister?: boolean; corpus?: string; laboAutorise?: boolean; connecter?: string; demo?: boolean } = $props();

	const compteurs = $derived(
		(
			[
				['accorde', session.compteurs.accordes, t(session.compteurs.accordes > 1 ? 'accordés' : 'accordé', 'settled')],
				['conflit', session.compteurs.enConflit, t('en conflit', 'in conflict')],
				['desynchronise', session.compteurs.desynchronises, t('à réparer', 'to repair')]
			] as const
		).map(([etat, n, nom]) => ({ etat, n, nom }))
	);

	const usage = $derived(session.suivi.usage);

	// Wiping everything takes two clicks: the first one only arms the button.
	let arme = $state(false);
	function remettre() {
		if (arme) session.remettreAZero();
		arme = !arme;
	}

	// A button often goes away once it has done its job (a fact opened, a value chosen), and focus would fall back
	// to the top of the page. It stays in the panel instead: the next Tab reaches the next step.
	let dernier: Element | null = null;
	const garderFocus = (aside: HTMLElement) => {
		void [session.selection, session.faits, session.approuve, session.echange];
		// Once the screen has caught up with the change: only then is the button gone.
		tick().then(() => {
			if (dernier && !dernier.isConnected && document.activeElement === document.body) aside.focus({ preventScroll: true });
		});
	};

	// A new subject or a new answer: the panel shows what there is to act on. On a tall screen that is the top,
	// where everything fits; on a laptop or a phone it scrolls just enough, so the buttons to decide are never under the fold.
	let vu: { selection: string | null; echange: Session['echange'] } | null = null;
	const cadrer = (panneau: HTMLElement) => {
		const { selection, echange, faitChoisi: fait } = session;
		const repondu = echange !== null && echange !== vu?.echange;
		const nouveau = repondu || selection !== vu?.selection;
		vu = { selection, echange };
		if (!nouveau) return;
		const etat = fait && session.etats[fait.id];
		tick().then(() => {
			// One scroll per change, glided: two in a row would cut each other off mid-way.
			const aller = (el: Element | null | undefined, block: ScrollLogicalPosition) =>
				el ? el.scrollIntoView({ block, behavior: comportement() }) : panneau.scrollTo({ top: 0, behavior: comportement() });
			const fiche = panneau.querySelector('#fiche');
			if (etat === 'desynchronise') return aller(fiche?.querySelector('.reparer'), 'start');
			if (fait?.verite != null) return aller(null, 'start');
			// An answer that just came is never pushed out of sight: it sits on top, the sheet right under it.
			if (repondu) return aller(panneau.querySelector('[data-testid=reponse]'), fiche ? 'start' : 'nearest');
			aller(fiche ?? panneau.querySelector('#noeud'), 'nearest');
		});
	};
</script>

<aside class={['ui', { film: demo }]} id="panneau" tabindex="-1" onfocusin={(e) => (dernier = e.target as Element)} {@attach cadrer} {@attach garderFocus}>
	<p class="compteurs" data-testid="compteurs">
		{#each compteurs as { etat, n, nom } (etat)}
			<span class={etat}>
				<!-- The one moving part of the panel: a count that changes steps in, so the eye catches it. -->
				{#key n}
					<b in:fly={{ y: 14, duration: prefersReducedMotion.current ? 0 : 320, easing: expoOut }}>{n}</b>
				{/key}
				{nom}
				<Marque {etat} />
			</span>
		{/each}
	</p>

	<!-- The tour is a film: its caption drives. The panel shows each step's result and takes no click,
	     so what is on screen can never run ahead of the step, or away from it. -->
	<div inert={demo}>
	{#if !demo}<Guide {session} secondaire={accueil} {connecter} />{/if}
	<Demander {session} lecture={demo} />
	{#if session.modele && !demo}<Agent {session} />{/if}

	{#if session.message}<p class="erreur" role="alert">{session.message}</p>{/if}
	{#if session.faitChoisi}{#key session.faitChoisi.id}<Fiche {session} {corpus} {laboAutorise} />{/key}{/if}
	{#if session.noeudChoisi}<Noeud {session} />{/if}
	{#if !session.faitChoisi}<Faits {session} />{/if}
	{#if !demo}
	{#if !session.selection}<Ajouter {session} />{/if}
	{#if session.suivi.signalements.length || session.suivi.sansReponse.length}<Suivi {session} />{/if}
	{#if session.journal.length}<Journal {session} />{/if}
	{#if session.envois.length || session.reports.length || session.transmissions.length}<Envois {session} />{/if}

	<footer>
		<p class="trace">
			{#if session.donnees.fictif}{t('Données fictives.', 'Fictional data.')}{/if}
			{#if session.donnees.source}
				{@const s = session.donnees.source}
				{t('Données réelles :', 'Real data:')} <a href={s.url} target="_blank" rel="noreferrer">{s.nom}</a>, {t('licence', 'licence')} {s.licence}.
			{/if}
			{#if session.modele}
				{t(`IA branchée : ${session.modele}. La valeur ne vient jamais d'elle.`, `AI connected: ${session.modele}. The value never comes from it.`)}
			{:else}
				{t('Aucune IA branchée : recherche par mots-clés.', 'No AI connected: keyword search.')}
			{/if}
		</p>
		{#if usage.questions}
			<p class="trace" data-testid="usage">
				{t('Cette visite :', 'This visit:')} {usage.questions} question{usage.questions > 1 ? 's' : ''}, {t('dont', 'of which')} {usage.questions - usage.parModele}
				{t('sans appeler de modèle', 'without calling a model')} · {usage.jetons} token{usage.jetons > 1 ? 's' : ''} {t(`dépensé${usage.jetons > 1 ? 's' : ''}`, 'spent')}.
			</p>
		{/if}
		{#if connecter}<a href={connecter}>{t('Connecter une IA à ce cerveau', 'Connect an AI to this brain')}</a>{/if}
		<Sauvegarde {session} {persister} />
		<button class="discret" onclick={remettre} onblur={() => (arme = false)}>
			{arme ? t('Confirmer : tout effacer', 'Confirm: erase everything') : t('Remettre à zéro', 'Reset')}
		</button>
	</footer>
	{/if}
	</div>
</aside>

<style>
	.erreur { border-left: 2px solid var(--conflit); margin-inline: 1.1rem; padding-left: .5rem; }
	aside {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		background: var(--surface);
		border-left: 1px solid var(--surface-2);
	}
	.film :global(:is(#fiche, #noeud) :is(button, form, .actions)),
	.film :global(.reparer > details:not([open], .controle)) {
		display: none;
	}
	.compteurs {
		position: sticky;
		/* -1px: a fractional panel edge would otherwise let one row of scrolled text show above the counters. */
		top: -1px;
		padding-top: 1px;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin: 0;
		font: 600 0.75rem/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		background: var(--surface);
		border-bottom: 1px solid var(--surface-2);
	}
	.compteurs span {
		padding: 0.7rem 0.9rem 0.75rem;
		overflow: hidden;
		border-top: 4px solid currentColor;
	}
	.compteurs b {
		display: block;
		font-size: 2.4rem;
		line-height: 1;
		letter-spacing: 0;
	}
	.accorde {
		color: var(--accord);
	}
	.conflit {
		color: var(--conflit);
	}
	.desynchronise {
		color: var(--reparer);
	}
	footer,
	aside :global(section) {
		margin: 0;
		padding: 1rem 1.1rem 1.1rem;
		border-bottom: 1px solid var(--surface-2);
		/* A block scrolled into view stops under the counters, not behind them. */
		scroll-margin-top: 4.9rem;
	}
	aside :global([data-testid='reponse']) {
		scroll-margin-top: 5.6rem;
	}
	footer {
		display: grid;
		justify-items: start;
		gap: 0.8rem;
		border-bottom: 0;
	}
	footer p {
		margin: 0;
	}
	/* Low specificity on purpose: a component spaces its own headings. */
	aside :global(:where(:is(h2, h3):not(.etiquette))) {
		margin: 0;
		font-size: 1.2rem;
		line-height: 1.25;
	}
	aside :global(:where(h3:not(.etiquette))) {
		font-size: 1rem;
	}
	/* The title of what is open, and the way to close it. */
	aside :global(.tete) {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.8rem;
	}
	aside :global(.fermer) {
		flex: none;
		min-height: 2rem;
		padding: 0.2rem 0.6rem;
		font-size: 0.75rem;
	}
	@media (pointer: coarse) {
		aside :global(.fermer) {
			min-height: 2.75rem;
		}
	}
	@media (max-width: 760px) {
		aside {
			border-left: 0;
			border-top: 1px solid var(--surface-2);
		}
		.compteurs b {
			font-size: 1.9rem;
		}
	}
</style>
