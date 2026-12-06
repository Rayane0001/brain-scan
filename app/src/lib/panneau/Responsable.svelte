<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import type { Fait } from '@brainscan/moteur/types.ts';
	import { jour } from '#lib/assistant/reparation.ts';
	import { enumerer } from '#lib/responsables.ts';
	import type { Session } from './session.svelte.ts';

	// Who can settle this fact: the teams owning its pages. Shown only while a human is needed:
	// the pages disagree, or someone flagged the answer.
	let { session, fait }: { session: Session; fait: Fait } = $props();

	const conflit = $derived(enConflit(fait));
	const signalement = $derived(session.suivi.signalements.find((s) => s.fait === fait.id));
	const equipes = $derived(session.responsables(fait));
	const transmis = $derived(session.suivi.transmis.includes(fait.id));
</script>

{#if conflit || signalement}
	<div class="responsable" data-testid="responsable">
		{#if signalement}
			<p>
				<strong>Réponse signalée</strong>
				« {signalement.valeur} {fait.unite} » a été signalée comme fausse le {jour(signalement.date)}. L'assistant la donne
				encore, avec cet avertissement, jusqu'à ce qu'un humain vérifie.
			</p>
		{/if}
		<!-- One line: the choice itself stays right under it, on screen. -->
		<p>
			{#if equipes.length}
				{conflit ? 'À choisir par' : 'À vérifier par'} : <b>{enumerer(equipes)}</b>{equipes.length > 1 ? ', ensemble' : ''}.
				{#if transmis}
					<span class="ok">Transmis</span> · <a href="#envois" onclick={() => document.querySelector('#envois details')?.setAttribute('open', '')}>voir le message</a>
				{:else}
					<button class="lien" onclick={() => session.transmettre(fait.id)}>Passer au responsable</button>
				{/if}
			{:else}
				Aucune équipe n'est reliée à ces pages dans le cerveau : il n'y a personne à prévenir.
			{/if}
		</p>
		{#if signalement && !conflit}
			<button onclick={() => session.confirmer(fait.id)}>Confirmer {signalement.valeur} {fait.unite}</button>
		{/if}
	</div>
{/if}

<style>
	.responsable {
		margin: 0 0 0.9rem;
		padding: 0.5rem 0.75rem 0.6rem;
		font-size: 0.9rem;
		background: var(--fond);
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	p {
		margin: 0;
	}
	p + p {
		margin-top: 0.35rem;
	}
	strong {
		margin-right: 0.3em;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--reparer);
	}
	/* The hand-over sits in its sentence. */
	.lien {
		display: inline;
		min-height: 0;
		font-size: inherit;
	}
	.ok {
		white-space: nowrap;
	}
	.responsable > button {
		margin-top: 0.6rem;
	}
</style>
