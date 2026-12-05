<script lang="ts">
	import type { Correction, EtatCorrection } from '@brainscan/moteur/rappel/index.ts';
	import type { Session } from '../panneau/session.svelte';

	let { correction, session }: { correction: Correction; session: Session } = $props();
	const etats: Record<EtatCorrection, string> = {
		a_rediger: 'Rédaction en cours', proposee: 'À approuver', approuvee: 'Approuvée',
		envoyee_simulee: 'Envoi simulé', rejetee: 'Rejetée', revue_manuelle: 'Revue manuelle', obsolete: 'Obsolète'
	};
	const modes = { ia: 'Rédigé par l’IA', secours: 'Texte de secours', injecte: 'Texte injecté' };
	const estPage = $derived(correction.cible.type === 'page');
	const editable = $derived(correction.etat === 'a_rediger' || correction.etat === 'proposee' ||
		correction.etat === 'revue_manuelle' || (!estPage && correction.etat === 'approuvee'));
	const titre = $derived(correction.etat === 'approuvee' && estPage
		? 'Correction approuvée — page non modifiée' : etats[correction.etat]);
	let rejette = $state(false);
	let motif = $state('');
</script>

<p class="etat">{titre}</p>
{#if correction.proposition}
	<div class="brouillon">
		<p class="mode">{modes[correction.proposition.mode]}</p>
		{#if session.raisons[correction.id]}<p class="raison">{session.raisons[correction.id]}</p>{/if}
		<p><strong>{correction.proposition.objet}</strong></p>
		<p class="texte">{correction.proposition.texte}</p>
	</div>
{/if}
{#if editable}
	<div class="actions">
		{#if correction.etat === 'proposee'}
			<button onclick={() => session.approuver(correction)}>Approuver</button>
		{/if}
		{#if correction.etat === 'approuvee' && !estPage}
			<button onclick={() => session.envoyer(correction.id)}>Envoyer (simulé)</button>
		{/if}
		{#if correction.etat === 'revue_manuelle' && session.peutRediger(correction)}
			<button disabled={session.redactions.has(correction.id)} onclick={() => session.reprendreRedaction(correction)}>
				{session.redactions.has(correction.id) ? 'Rédaction en cours' : 'Rédiger à nouveau'}
			</button>
		{/if}
		{#if correction.etat !== 'revue_manuelle'}
			<button class="secondaire" onclick={() => session.revue(correction.id)}>Revue manuelle</button>
		{/if}
		<button class="secondaire" aria-expanded={rejette} onclick={() => rejette = !rejette}>Rejeter</button>
	</div>
	{#if rejette}
		<form onsubmit={(e) => {
			e.preventDefault();
			session.rejeter(correction.id, motif);
		}}>
			<label>Motif du rejet <input bind:value={motif} required /></label>
			<button>Confirmer le rejet</button>
		</form>
	{/if}
{/if}

<style>
	p { margin: 0.25rem 0; }
	.etat { color: var(--jaune); font-weight: 650; }
	.brouillon { border-left: 2px solid var(--orange); padding: 0.25rem 0.65rem; }
	.mode { color: var(--orange); font-size: 0.88rem; font-weight: 700; }
	.raison { font-size: 0.88rem; }
	.texte { white-space: pre-line; overflow-wrap: anywhere; }
	.actions, form { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin-top: .5rem; }
	.actions button.secondaire { background: var(--surface-2); color: var(--creme); }
</style>
