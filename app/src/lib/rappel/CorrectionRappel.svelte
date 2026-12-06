<script lang="ts">
	import type { Correction, EtatCorrection } from '@brainscan/moteur/rappel/index.ts';
	import { couper } from '#lib/assistant/reparation.ts';
	import type { Session } from '../panneau/session.svelte';

	let { correction, session, faitId, lectureSeule = false }: { correction: Correction; session: Session; faitId?: string; lectureSeule?: boolean } = $props();
	const etats: Record<EtatCorrection, string> = {
		a_rediger: 'Rédaction en cours', proposee: 'À approuver', approuvee: 'Approuvée',
		envoyee_simulee: 'Envoi simulé', rejetee: 'Rejetée', revue_manuelle: 'Revue manuelle', obsolete: 'Obsolète'
	};
	const modes = { ia: 'Rédigé par l’IA', secours: 'Texte de secours', injecte: 'Texte injecté' };
	const estPage = $derived(correction.cible.type === 'page');
	const fait = $derived(faitId ? session.faits.find((f) => f.id === faitId) : session.faitChoisi);
	const editable = $derived(!lectureSeule && (correction.etat === 'a_rediger' || correction.etat === 'proposee' ||
		correction.etat === 'revue_manuelle' || (!estPage && correction.etat === 'approuvee')));
	const titre = $derived(correction.etat === 'approuvee' && estPage
		? 'Correction approuvée — page non modifiée' : etats[correction.etat]);
	let rejette = $state(false);
	let motif = $state('');
</script>

<p class="etat">{titre}</p>
{#if correction.proposition}
	<div class="brouillon" data-testid="brouillon-correction">
		<p class="mode">{modes[correction.proposition.mode]}</p>
		{#if session.raisons[correction.id]}<p class="raison">{session.raisons[correction.id]}</p>{/if}
		<p><strong>{correction.proposition.objet}</strong></p>
		{#if correction.cible.type === 'page' && fait?.verite}
			{@const section = correction.cible.section}
			{@const [avant, valeur, apres] = couper(correction.proposition.texte, fait.verite)}
			<blockquote class="texte">{avant}<mark>{valeur}</mark>{apres}</blockquote>
			{#if session.corrections.some((c) => c.section.id === section && c.valide)}
				<p class="trace">Vérifié par le code : la valeur décidée y est, l’ancienne n’y est plus.</p>
			{/if}
		{:else}
			<p class="texte">{correction.proposition.texte}</p>
		{/if}
	</div>
{:else if session.raisons[correction.id]}
	<p class="raison">{session.raisons[correction.id]}</p>
{/if}
{#if editable}
	<div class="actions">
		{#if correction.etat === 'proposee'}
			{#if correction.cible.type === 'page'}
				{@const section = correction.cible.section}
				<button onclick={() => session.approuverPage(fait!.id, section)}>Approuver la correction</button>
				{#if session.modele}
					<button class="discret" onclick={() => session.reformuler(fait!.id, section)}>Reformuler avec l'IA</button>
				{/if}
			{:else}
				<button onclick={() => session.approuver(correction)}>Approuver</button>
			{/if}
		{/if}
		{#if correction.etat === 'approuvee' && correction.cible.type === 'personne'}
			{@const recu = correction.cible.recus[0]}
			<button onclick={() => session.prevenir(recu)}>Envoyer (simulé)</button>
		{/if}
		{#if correction.etat === 'revue_manuelle' && session.peutRediger(correction)}
			<button disabled={session.redactions.has(correction.id)} onclick={() => {
				if (correction.cible.type === 'page' && session.modele && fait) {
					void session.reformuler(fait.id, correction.cible.section);
				} else session.reprendreRedaction(correction);
			}}>
				{session.redactions.has(correction.id) ? 'Rédaction en cours' : 'Rédiger à nouveau'}
			</button>
		{/if}
		{#if correction.etat !== 'revue_manuelle'}
			<button class="discret" onclick={() => session.revue(correction.id)}>Revue manuelle</button>
		{/if}
		<button class="discret" aria-expanded={rejette} onclick={() => rejette = !rejette}>Rejeter</button>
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
	.etat { color: var(--accord); font-weight: 650; }
	.brouillon { border-left: 2px solid var(--reparer); padding: 0.25rem 0.65rem; }
	.mode { color: var(--reparer); font-size: 0.88rem; font-weight: 700; }
	.raison { font-size: 0.88rem; }
	.texte { white-space: pre-line; overflow-wrap: anywhere; }
	.actions, form { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin-top: .5rem; }
</style>
