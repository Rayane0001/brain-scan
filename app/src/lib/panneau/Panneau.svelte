<script lang="ts">
	import Demander from './Demander.svelte';
	import Envois from './Envois.svelte';
	import Fiche from './Fiche.svelte';
	import Noeud from './Noeud.svelte';
	import type { Session } from './session.svelte.ts';

	let { session }: { session: Session } = $props();
	const c = $derived(session.compteurs);
	const s = (n: number) => (n > 1 ? 's' : '');
</script>

<aside>
	<p class="compteurs" data-testid="compteurs">
		<span class="accorde"><b>{c.accordes}</b> accordé{s(c.accordes)}</span>
		<span class="conflit"><b>{c.enConflit}</b> en conflit</span>
		<span class="reparer"><b>{c.desynchronises}</b> à réparer</span>
	</p>

	<Demander {session} />

	{#if session.faitChoisi}
		<Fiche {session} />
	{:else if !session.noeudChoisi}
		<p class="vide">Choisissez un neurone pour voir ce que disent les pages.</p>
	{/if}

	{#if session.noeudChoisi}<Noeud {session} />{/if}
	{#if session.envois.length}<Envois {session} />{/if}

	<footer>
		{#if session.donnees.fictif}<span>Entreprise et données fictives</span>{/if}
		<a href="/connecter">Connecter une IA</a>
		<button class="discret" onclick={() => session.remettreAZero()}>Remettre à zéro</button>
	</footer>
</aside>

<style>
	aside {
		--mono: ui-monospace, 'Cascadia Mono', Consolas, 'Liberation Mono', monospace;
		background: var(--surface);
		border-left: 1px solid var(--surface-2);
		overflow-y: auto;
		line-height: 1.45;
	}
	.compteurs {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin: 0;
		font: 600 0.72rem/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		border-bottom: 1px solid var(--surface-2);
	}
	.compteurs span {
		padding: 0.8rem 0.9rem;
		border-top: 4px solid currentColor;
	}
	.compteurs b {
		display: block;
		font-size: 2.4rem;
		line-height: 1;
		letter-spacing: 0;
	}
	/* The mark after each label is a shape, so a state never reads by colour alone. */
	.compteurs span::after {
		margin-left: 0.4em;
	}
	.accorde {
		color: var(--jaune);
	}
	.accorde::after {
		content: '●';
	}
	.conflit {
		color: var(--rouge);
	}
	.conflit::after {
		content: '▲';
	}
	.reparer {
		color: var(--orange);
	}
	.reparer::after {
		content: '◆';
	}
	.vide,
	footer,
	aside :global(section) {
		margin: 0;
		padding: 1rem 1.1rem;
		border-bottom: 1px solid var(--surface-2);
	}
	.vide {
		opacity: 0.75;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1rem;
		font-size: 0.85rem;
		border-bottom: 0;
	}
	footer span {
		flex: 1 1 100%;
		opacity: 0.75;
	}

	aside :global(h2),
	aside :global(h3) {
		margin: 0.15rem 0 0.7rem;
		font-size: 1.15rem;
		line-height: 1.25;
	}
	aside :global(h3) {
		font-size: 1rem;
	}
	aside :global(.etiquette) {
		margin: 0;
		font: 600 0.7rem/1.2 var(--mono);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--jaune);
	}
	aside :global(a) {
		color: var(--jaune);
		text-underline-offset: 0.2em;
	}
	aside :global(ul) {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	aside :global(button) {
		min-height: 2.75rem;
		padding: 0.5rem 0.85rem;
		font: 700 0.85rem/1.2 var(--mono);
		color: var(--fond);
		background: var(--jaune);
		border: 0;
		cursor: pointer;
	}
	aside :global(button:hover) {
		background: var(--creme);
	}
	aside :global(button:disabled) {
		opacity: 0.5;
		cursor: wait;
	}
	aside :global(button.discret) {
		color: var(--creme);
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	aside :global(button.discret:hover) {
		box-shadow: inset 0 0 0 1px var(--creme);
	}
	aside :global(input) {
		min-height: 2.75rem;
		padding: 0 0.7rem;
		font: inherit;
		color: var(--creme);
		background: var(--fond);
		border: 1px solid var(--surface-2);
	}
	aside :global(mark) {
		padding: 0 0.15em;
		color: var(--fond);
		background: var(--jaune);
	}
	aside :global([role='alert']) {
		margin: 0.6rem 0 0;
		padding-left: 0.6rem;
		border-left: 4px solid var(--rouge);
	}
</style>
