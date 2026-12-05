<script lang="ts">
	import type { Session } from './session.svelte.ts';

	// Every choice and graph change, newest first: who, when, why. Each line opens its subject; the latest one per subject can be undone.
	let { session }: { session: Session } = $props();

	const heure = (date: string) => new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
</script>

<section aria-labelledby="titre-journal">
	<h2 class="etiquette" id="titre-journal">Historique · {session.journal.length}</h2>
	<ol>
		{#each session.journal.toReversed() as d (d.id)}
			<li class={d.type}>
				<button class="discret ligne" onclick={() => session.selectionner('noeud' in d ? d.noeud.id : d.fait)}>
					{#if 'noeud' in d}
						<span class="sujet">{d.noeud.libelle}</span>
						<span>
							<b>{d.type === 'ajout' ? 'Ajouté' : 'Supprimé'}</b>
							{#if d.liens.length}<small>{d.liens.length} lien{d.liens.length > 1 ? 's' : ''}</small>{/if}
						</span>
					{:else}
						<span class="sujet">{d.sujet}</span>
						<span>
							{#if d.type === 'choix'}
								<b>{d.valeur} {d.unite}</b>
								{#if d.ecartees.length}<s>{d.ecartees.map((v) => `${v} ${d.unite}`).join(', ')}</s>{/if}
							{:else}
								<b>Rouvert</b> <s>{d.valeur} {d.unite}</s>
							{/if}
						</span>
					{/if}
					<small>{d.par} · <time datetime={d.date}>{heure(d.date)}</time></small>
					{#if d.note}<q>{d.note}</q>{/if}
				</button>
				{#if session.annulable(d)}
					<button class="discret annuler" onclick={() => session.annuler(d.id)} aria-label="Annuler {d.id}">Annuler</button>
				{/if}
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
	li {
		display: flex;
		align-items: stretch;
		gap: 0.3rem;
	}
	.annuler {
		flex: none;
		padding-inline: 0.6rem;
		font-size: 0.75rem;
	}
	.ligne {
		display: grid;
		gap: 0.15rem;
		flex: 1;
		min-width: 0;
		padding: 0.5rem 0.7rem;
		text-align: start;
		background: var(--fond);
		border-left: 4px solid var(--accord);
	}
	.reouverture .ligne,
	.suppression .ligne {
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
