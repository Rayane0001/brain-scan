<script lang="ts">
	import type { Correction, EtatCorrection } from '@brainscan/moteur/rappel/index.ts';
	import { couper } from '#lib/assistant/reparation.ts';
	import { t } from '#lib/traduire.ts';
	import { ROUTINE } from '../panneau/rappel.svelte.ts';
	import type { Session } from '../panneau/session.svelte';

	// `deplie`: the message to a person is open; the panel keeps it folded, three near-identical letters are a wall.
	let { correction, session, faitId, lectureSeule = false, deplie = false }: { correction: Correction; session: Session; faitId?: string; lectureSeule?: boolean; deplie?: boolean } = $props();
	const etats: Record<EtatCorrection, string> = {
		a_rediger: t('Rédaction en cours', 'Being drafted'), proposee: t('À approuver', 'To approve'), approuvee: t('Approuvée', 'Approved'),
		envoyee_simulee: t('Envoi simulé', 'Sent (simulated)'), rejetee: t('Rejetée', 'Rejected'), revue_manuelle: t('Revue manuelle', 'Manual review'), obsolete: t('Obsolète', 'Obsolete')
	};
	const modes = { ia: t('rédigé par l’IA', 'written by the AI'), secours: t('texte de secours', 'fallback text'), injecte: t('texte injecté', 'injected text') };
	// A text that is not the model's is said only when that is news: a fallback after a failure, not the routine swap.
	const raison = $derived(ROUTINE.includes(session.raisons[correction.id]) ? '' : session.raisons[correction.id]);
	const origine = $derived(correction.proposition && (correction.proposition.mode !== 'secours' || raison) ? modes[correction.proposition.mode] : null);
	const estPage = $derived(correction.cible.type === 'page');
	const fait = $derived(faitId ? session.faits.find((f) => f.id === faitId) : session.faitChoisi);
	const editable = $derived(!lectureSeule && (correction.etat === 'a_rediger' || correction.etat === 'proposee' ||
		correction.etat === 'revue_manuelle' || (!estPage && correction.etat === 'approuvee')));
	let rejette = $state(false);
	let motif = $state('');
	// An approved page goes back to the company's own wiki: its corrected text, one click away.
	let copie = $state<'faite' | 'refusee' | null>(null);
	async function copier(texte: string) {
		try {
			await navigator.clipboard.writeText(texte);
			copie = 'faite';
		} catch {
			copie = 'refusee';
		}
	}
</script>

<p class="etat" data-etat={correction.etat}>{etats[correction.etat]}{#if origine}<span class="mode"> · {origine}</span>{/if}</p>
{#if raison}<p class="raison">{raison}</p>{/if}
{#if correction.proposition}
	<div class="brouillon" data-testid="brouillon-correction" data-mode={correction.proposition.mode}>
		{#if correction.cible.type === 'page' && fait?.verite}
			{@const section = correction.cible.section}
			{@const [avant, valeur, apres] = couper(correction.proposition.texte, fait.verite)}
			<blockquote class="texte">{avant}{#if valeur}<mark>{valeur}</mark>{/if}{apres}</blockquote>
			{#if session.corrections.some((c) => c.section.id === section && c.valide)}
				<p class="trace">✓ {t('Vérifié par le code', 'Checked by the code')}</p>
			{/if}
		{:else}
			<details open={deplie}>
				<summary>{t('Lire le message', 'Read the message')}</summary>
				<p><strong>{correction.proposition.objet}</strong></p>
				<p class="texte">{correction.proposition.texte}</p>
			</details>
		{/if}
	</div>
{/if}
{#if estPage && correction.etat === 'approuvee' && correction.proposition}
	{@const texte = correction.proposition.texte}
	<div class="actions">
		<button class="discret" onclick={() => copier(texte)}>{copie === 'faite' ? t('Texte copié', 'Text copied') : t('Copier le texte corrigé', 'Copy the corrected text')}</button>
	</div>
	{#if copie === 'refusee'}<p role="alert">{t("Le navigateur a refusé l'accès au presse-papiers : sélectionnez le texte à la main.", 'The browser refused access to the clipboard: select the text by hand.')}</p>{/if}
{/if}
{#if editable}
	<div class="actions">
		{#if correction.etat === 'proposee'}
			{#if correction.cible.type === 'page'}
				{@const section = correction.cible.section}
				<button onclick={() => session.approuverPage(fait!.id, section)}>{t('Approuver la correction', 'Approve the correction')}</button>
				{#if session.modele}
					<button class="discret" onclick={() => session.reformuler(fait!.id, section)}>{t("Reformuler avec l'IA", 'Rephrase with the AI')}</button>
				{/if}
			{:else}
				<button onclick={() => session.approuver(correction)}>{t('Approuver', 'Approve')}</button>
			{/if}
		{/if}
		{#if correction.etat === 'approuvee' && correction.cible.type === 'personne'}
			{@const recu = correction.cible.recus[0]}
			<button onclick={() => session.prevenir(recu)}>{t('Envoyer (simulé)', 'Send (simulated)')}</button>
		{/if}
		{#if correction.etat === 'revue_manuelle' && session.peutRediger(correction)}
			<button disabled={session.redactions.has(correction.id)} onclick={() => {
				if (correction.cible.type === 'page' && session.modele && fait) {
					void session.reformuler(fait.id, correction.cible.section);
				} else session.reprendreRedaction(correction);
			}}>
				{session.redactions.has(correction.id) ? t('Rédaction en cours', 'Being drafted') : t('Rédiger à nouveau', 'Draft again')}
			</button>
		{/if}
		{#if correction.etat !== 'revue_manuelle'}
			<button class="discret" onclick={() => session.revue(correction.id)}>{t('Revue manuelle', 'Manual review')}</button>
		{/if}
		<button class="discret" aria-expanded={rejette} onclick={() => rejette = !rejette}>{t('Rejeter', 'Reject')}</button>
	</div>
	{#if rejette}
		<form onsubmit={(e) => {
			e.preventDefault();
			session.rejeter(correction.id, motif);
		}}>
			<label>{t('Motif du rejet', 'Reason for rejecting')} <input bind:value={motif} required /></label>
			<button>{t('Confirmer le rejet', 'Confirm the rejection')}</button>
		</form>
	{/if}
{/if}

<style>
	p { margin: 0.25rem 0; }
	.etat { color: var(--reparer); font: 700 0.75rem/1.2 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; }
	.etat[data-etat='approuvee'], .etat[data-etat='envoyee_simulee'] { color: var(--accord); }
	.mode { color: var(--discret); }
	.brouillon { border-left: 2px solid var(--surface-2); padding: 0.1rem 0.65rem; }
	blockquote { margin: 0.2rem 0; }
	summary { cursor: pointer; color: var(--discret); font-size: 0.88rem; }
	.raison { font-size: 0.88rem; }
	.texte { white-space: pre-line; overflow-wrap: anywhere; }
	.actions, form { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin-top: .5rem; }
</style>
