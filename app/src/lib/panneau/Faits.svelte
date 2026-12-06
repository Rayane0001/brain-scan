<script lang="ts">
	import { etatFait } from '@brainscan/moteur/moteur.ts';
	import type { EtatFait } from '@brainscan/moteur/types.ts';
	import { t } from '#lib/traduire.ts';
	import Marque from './Marque.svelte';
	import type { Session } from './session.svelte.ts';

	// The brain as a list: the way in without a mouse, and the first thing to do when nothing is chosen.
	let { session }: { session: Session } = $props();

	const RANG: Record<EtatFait, number> = { conflit: 0, desynchronise: 1, accorde: 2 };

	const lignes = $derived(
		session.faits
			.map((fait) => {
				const etat = etatFait(fait, session.recus, session.approuve);
				const valeurs = new Set(fait.enonces.map((e) => e.valeur)).size;
				const signale = session.signale(fait.id);
				return {
					id: fait.id,
					etat,
					signale,
					// The label the brain shows for this fact, so the list and the brain read the same.
					libelle: session.noeuds.find((n) => n.id === fait.id)?.libelle ?? fait.sujet,
					resume: { conflit: t(`${valeurs} valeurs`, `${valeurs} values`), desynchronise: t('à réparer', 'to repair'), accorde: signale ? t('signalé', 'flagged') : t('accordé', 'settled') }[etat]
				};
			})
			.sort((a, b) => RANG[a.etat] - RANG[b.etat])
	);
</script>

<section aria-labelledby="titre-faits">
	<h2 class="etiquette" id="titre-faits">{t('Faits du cerveau', 'Facts in the brain')}</h2>
	<ul>
		{#each lignes as ligne (ligne.id)}
			<li>
				<button onclick={() => session.selectionner(ligne.id)}>
					<Marque etat={ligne.etat} />
					<span>{ligne.libelle}</span>
					<small class={[ligne.etat, { signale: ligne.signale }]}>{ligne.resume}</small>
				</button>
			</li>
		{/each}
	</ul>
	{#if !lignes.length}<p class="trace">{t('Ce cerveau ne contient encore aucun fait.', 'This brain holds no fact yet.')}</p>{/if}
</section>

<style>
	ul {
		margin-top: 0.6rem;
	}
	li {
		border-top: 1px solid var(--surface-2);
	}
	button {
		width: 100%;
		justify-content: flex-start;
		gap: 0.7rem;
		padding: 0.6rem 0.4rem;
		font: inherit;
		text-align: left;
		color: var(--encre);
		background: transparent;
	}
	span {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	small {
		font: 600 0.75rem/1.2 var(--mono);
		letter-spacing: 0.04em;
		white-space: nowrap;
		color: var(--discret);
	}
	small.conflit {
		color: var(--conflit);
	}
	small.desynchronise,
	small.signale {
		color: var(--reparer);
	}
	@media (hover: hover) {
		button:hover {
			color: var(--encre);
			background: var(--fond);
		}
	}
</style>
