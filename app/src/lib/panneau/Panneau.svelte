<script lang="ts">
	import Demander from './Demander.svelte';
	import Fiche from './Fiche.svelte';
	import type { Session } from './session.svelte';

	let { session }: { session: Session } = $props();
	const c = $derived(session.compteurs);
</script>

<aside>
	{#if session.donnees.fictif}<p class="fictif">Entreprise et données fictives</p>{/if}

	<p class="compteurs" data-testid="compteurs">
		<span>{c.accordes} accordés</span>
		<span class="conflit">{c.enConflit} en conflit</span>
		<span class="reparer">{c.desynchronises} à réparer</span>
	</p>

	{#if session.message}<p class="erreur" role="alert">{session.message}</p>{/if}

	{#if session.faitChoisi}
		{#key session.faitChoisi.id}<Fiche {session} />{/key}
	{:else}
		<p>Choisissez un neurone pour voir ce que disent les pages.</p>
	{/if}

	<Demander {session} />

	<button onclick={() => session.remettreAZero()}>Remettre à zéro</button>
</aside>

<style>
	aside {
		background: var(--surface);
		padding: 1rem;
		overflow-y: auto;
	}
	.erreur { border-left: 2px solid var(--rouge); padding-left: .5rem; }
	aside :global(:focus-visible) { outline: 2px solid var(--jaune); outline-offset: 3px; }
	aside :global(button:disabled) { opacity: .65; cursor: default; }
	.fictif {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		opacity: 0.8;
	}
	.compteurs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1rem;
		font-weight: 600;
	}
	.conflit {
		color: var(--rouge);
	}
	.reparer {
		color: var(--orange);
	}
	aside :global(button) {
		font: inherit;
		cursor: pointer;
		padding: 0.35rem 0.7rem;
		background: var(--jaune);
		color: var(--fond);
		border: 0;
	}
	aside :global(input) {
		font: inherit;
		padding: 0.35rem 0.5rem;
	}
</style>
