<script lang="ts">
	import { categories } from '@brainscan/moteur/rappel/synthese.ts';
	import type { Lab } from './lab.svelte.ts';

	let { lab }: { lab: Lab } = $props();
	const libelles: Record<(typeof categories)[number], string> = {
		correct: 'corrects', incorrect: 'incorrects', historique: 'historiques (avant effet)', sansRapport: 'faits sans rapport',
		sansDate: 'sans date', doublonDestinataire: 'destinataire répété', repete: 'même identifiant', malforme: 'mal formés'
	};
	const resultat = $derived(lab.synthese?.resultat);
	const repartition = $derived.by(() => {
		const n = Object.fromEntries(categories.map((c) => [c, 0])) as Record<(typeof categories)[number], number>;
		for (const c of resultat?.categories ?? []) n[c]++;
		return n;
	});
</script>

<section aria-labelledby="t-synthese">
	<h2 id="t-synthese">2 · Reçus synthétiques <span class="badge synth">synthétique</span></h2>
	<div class="actions">
		<label>Graine <input type="number" bind:value={lab.graine} /></label>
		<label>Taille
			<select bind:value={lab.taille}>
				{#each [100, 1000, 10000, 100000] as n (n)}<option value={n}>{n.toLocaleString('fr-FR')}</option>{/each}
			</select>
		</label>
		<button class="primaire" onclick={() => lab.generer()}>Générer</button>
	</div>
	<fieldset class="grille">
		<legend>Mélange (poids relatifs)</legend>
		{#each categories as c (c)}
			<label>{libelles[c]} <input type="number" min="0" bind:value={lab.melange[c]} /></label>
		{/each}
	</fieldset>
	{#if lab.erreur}<p class="erreur" role="alert">{lab.erreur}</p>{/if}
	{#if resultat}
		<p data-testid="synthese-resume">
			<b>{resultat.recus.length.toLocaleString('fr-FR')}</b> reçus synthétiques (graine {lab.synthese?.graine})
			{#if lab.synthese?.pour !== lab.scenario}<span class="erreur"> · générés pour un ancien scénario : régénérez</span>{/if}
		</p>
		<p class="chiffres">{#each categories as c (c)}<span>{libelles[c]} <b>{repartition[c]}</b></span>{/each}</p>
	{/if}
</section>

<style>
	fieldset { border: 1px solid var(--surface-2); }
</style>
