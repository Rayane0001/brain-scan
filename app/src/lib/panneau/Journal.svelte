<script lang="ts">
	import type { Session } from './session.svelte.ts';

	// Every choice made, newest first: who, when, why, and what was set aside. Each line reopens its fact.
	let { session }: { session: Session } = $props();

	const heure = (date: string) => new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
</script>

<section aria-labelledby="titre-journal">
	<h2 class="etiquette" id="titre-journal">Décisions · {session.journal.length}</h2>
	<ol>
		{#each session.journal.toReversed() as d (d.id)}
			<li class={d.type}>
				<button class="discret" onclick={() => session.selectionner(d.fait)}>
					<span class="sujet">{d.sujet}</span>
					<span>
						{#if d.type === 'choix'}
							<b>{d.valeur} {d.unite}</b>
							{#if d.ecartees.length}<s>{d.ecartees.map((v) => `${v} ${d.unite}`).join(', ')}</s>{/if}
						{:else}
							<b>Rouvert</b> <s>{d.valeur} {d.unite}</s>
						{/if}
					</span>
					<small>{d.par} · <time datetime={d.date}>{heure(d.date)}</time></small>
					{#if d.note}<q>{d.note}</q>{/if}
				</button>
			</li>
		{/each}
	</ol>
</section>

<style>
	ol {
		margin: 0.5rem 0 0;
		padding: 0;
		list-style: none;
	}
	li + li {
		margin-top: 0.4rem;
	}
	button {
		display: grid;
		gap: 0.15rem;
		width: 100%;
		padding: 0.5rem 0.7rem;
		text-align: start;
		background: var(--fond);
		border-left: 4px solid var(--accord);
	}
	.reouverture button {
		border-left-color: var(--conflit);
	}
	b {
		font-family: var(--mono);
	}
	s {
		margin-inline-start: 0.4rem;
		color: var(--discret);
	}
	small,
	q {
		font-weight: 400;
		color: var(--discret);
	}
	q {
		font-style: italic;
	}
</style>
