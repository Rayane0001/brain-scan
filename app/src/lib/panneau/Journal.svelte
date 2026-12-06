<script lang="ts">
	import { t } from '#lib/traduire.ts';
	import Repli from './Repli.svelte';
	import type { Entree, Session } from './session.svelte.ts';

	// Every change, newest first: who, when, why. Each line opens its subject; an entry can be undone alone while nothing
	// later touched its subject, and the brain can go back to the moment before any entry. Going back is an entry too.
	let { session }: { session: Session } = $props();

	const heure = (date: string) => new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
	const nom = (id: string) => session.noeuds.find((n) => n.id === id)?.libelle ?? id;
	const sujet = (d: Entree) => ('fait' in d ? d.fait : 'noeud' in d ? d.noeud.id : 'lien' in d ? d.lien.source : 'avant' in d ? d.cible : null);
	const LIENS = { liaison: t('Relié', 'Linked'), deliaison: t('Délié', 'Unlinked'), validation: t('Lien validé', 'Link approved'), devalidation: t('Lien à revoir', 'Link to review') };
	const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
</script>

<Repli id="titre-journal" titre="{t('Historique', 'History')} · {session.journal.length}">
	<ol>
		{#each session.journal.toReversed() as d, i (d.id)}
			<li class={`j-${d.type}`}>
				<button class="discret ligne" onclick={() => session.selectionner(sujet(d))}>
					{#if 'annulees' in d}
						<span class="sujet">{t('Retour avant', 'Back to before')} {d.vers}</span>
						<span><small>{pluriel(d.annulees.length, 'changement')} défait{d.annulees.length > 1 ? 's' : ''}</small></span>
					{:else if 'lien' in d}
						<span class="sujet">{nom(d.lien.source)} ↔ {nom(d.lien.cible)}</span>
						<span><b>{LIENS[d.type]}</b></span>
					{:else if 'avant' in d}
						<span class="sujet">{d.apres}</span>
						<span><b>{t('Renommé', 'Renamed')}</b> <s>{d.avant}</s></span>
					{:else if 'pages' in d}
						{@const quoi = [d.pages.length && pluriel(d.pages.length, 'page'), d.personnes.length && pluriel(d.personnes.length, 'personne')].filter(Boolean)}
						<span class="sujet">{d.sujet}</span>
						<span>
							<b>{d.type === 'approbation' ? t('Réparation approuvée', 'Repair approved') : t('Réparation retirée', 'Repair withdrawn')}</b>
							<small>{quoi.join(', ')}</small>
						</span>
					{:else if 'noeud' in d}
						<span class="sujet">{d.noeud.libelle}</span>
						<span>
							<b>{d.type === 'ajout' ? t('Ajouté', 'Added') : t('Supprimé', 'Deleted')}</b>
							{#if d.liens.length}<small>{pluriel(d.liens.length, 'lien')}</small>{/if}
						</span>
					{:else}
						<span class="sujet">{d.sujet}</span>
						<span>
							{#if d.type === 'choix'}
								<b>{d.valeur} {d.unite}</b>
								{#if d.ecartees.length}<s>{d.ecartees.map((v) => `${v} ${d.unite}`).join(', ')}</s>{/if}
							{:else if d.type === 'confirmation'}
								<b>{t('Confirmé', 'Confirmed')}</b> {d.valeur} {d.unite} <small>{t('choix de l’IA', 'the AI’s choice')}</small>
							{:else if d.type === 'infirmation'}
								<b>{t('À confirmer', 'To confirm')}</b> {d.valeur} {d.unite} <small>{t('choix de l’IA', 'the AI’s choice')}</small>
							{:else}
								<b>{t('Rouvert', 'Reopened')}</b> <s>{d.valeur} {d.unite}</s>
							{/if}
						</span>
					{/if}
					<small>{d.id} · {d.par} · <time datetime={d.date}>{heure(d.date)}</time></small>
					{#if d.note}<q>{d.note}</q>{/if}
				</button>
				<div class="actions">
					{#if session.annulable(d)}
						<button class="discret" onclick={() => session.annuler(d.id)} aria-label="{t('Annuler', 'Undo')} {d.id}">{t('Annuler', 'Undo')}</button>
					{/if}
					{#if i > 0}
						<button class="discret" onclick={() => session.revenir(d.id)} aria-label="{t('Revenir avant', 'Go back to before')} {d.id}">{t('Revenir avant', 'Go back to before')}</button>
					{/if}
				</div>
			</li>
		{/each}
	</ol>
</Repli>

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
	.actions {
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 0.3rem;
	}
	.actions button {
		flex: 1;
		padding-inline: 0.6rem;
		font-size: 0.75rem;
	}
	.ligne {
		display: grid;
		gap: 0.15rem;
		flex: 1;
		min-width: 0;
		padding: 0.5rem 0.7rem;
		justify-content: stretch;
		justify-items: start;
		text-align: start;
		background: var(--fond);
		/* A coloured edge on a pill bends into a crescent: rows take the fields' corners. */
		border-radius: 0.6rem;
		border-left: 4px solid var(--accord);
	}
	/* Prefixed: `.retour` is already the site's back link. */
	.j-reouverture .ligne,
	.j-suppression .ligne,
	.j-deliaison .ligne,
	.j-devalidation .ligne,
	.j-desapprobation .ligne,
	.j-retour .ligne {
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
