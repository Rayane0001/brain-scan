<script lang="ts">
	import { categories } from '@brainscan/moteur/rappel/synthese.ts';
	import type { Lab } from './lab.svelte.ts';

	let { lab, onlance }: { lab: Lab; onlance?: () => void } = $props();
	const libelles: Record<(typeof categories)[number], string> = {
		correct: 'Réponses correctes', incorrect: 'Réponses erronées', historique: 'Avant la date d’effet', sansRapport: 'Faits sans rapport',
		sansDate: 'Sans date', doublonDestinataire: 'Même destinataire', repete: 'Même identifiant', malforme: 'Mal formées'
	};
	const resultat = $derived(lab.synthese?.resultat);
	const repartition = $derived.by(() => {
		const n = Object.fromEntries(categories.map((c) => [c, 0])) as Record<(typeof categories)[number], number>;
		for (const c of resultat?.categories ?? []) n[c]++;
		return n;
	});
	const erreurs = $derived([...lab.erreursScenario, lab.erreur, lab.erreurImpact].filter((e): e is string => !!e));
</script>

<div class="champs reglages">
	<label>Nombre de réponses
		<select bind:value={lab.taille}>
			{#each [100, 300, 400, 500, 600, 800, 1000, 10000, 100000] as n (n)}<option value={n}>{n.toLocaleString('fr-FR')}</option>{/each}
		</select>
	</label>
	<label>Graine (reproductible) <input type="number" bind:value={lab.graine} /></label>
</div>
<details>
	<summary>Mélange des réponses générées</summary>
	<div class="champs">
		{#each categories as c (c)}
			<label>{libelles[c]} <input type="number" min="0" bind:value={lab.melange[c]} /></label>
		{/each}
	</div>
</details>

<div class="actions">
	<button onclick={() => { lab.lancer(); onlance?.(); }} data-testid="lancer">Lancer la simulation</button>
	<span class="discret-texte">Construit le scénario, génère les réponses, analyse l’impact et ouvre l’incident simulé.</span>
</div>
{#if erreurs.length}
	<ul role="alert">{#each erreurs as e (e)}<li>{e}</li>{/each}</ul>
{/if}
{#if resultat}
	<p class="resume" data-testid="synthese-resume">
		<b>{resultat.recus.length.toLocaleString('fr-FR')}</b> reçus synthétiques (graine {lab.synthese?.graine})
		{#if lab.synthese?.pour !== lab.scenario}<strong class="perime"> · générés pour un ancien scénario : relancez</strong>{/if}
	</p>
	<details>
		<summary>Répartition générée</summary>
		<ul class="repartition">{#each categories as c (c)}<li>{libelles[c]} <b>{repartition[c].toLocaleString('fr-FR')}</b></li>{/each}</ul>
	</details>
{/if}

<style>
	.reglages { margin-bottom: 0.4rem; }
	.resume { margin: 1rem 0 0; }
	.resume b { font: 700 1.1rem var(--police-titre); }
	.perime { color: var(--reparer); }
	.repartition { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 0.3rem 1rem; font-size: 0.85rem; }
	.repartition b { font-family: var(--police-code); }
</style>
