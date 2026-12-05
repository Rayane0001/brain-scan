<script lang="ts">
	import Cas from '#lib/lab/Cas.svelte';
	import Chronologie from '#lib/lab/Chronologie.svelte';
	import { lireLab } from '#lib/lab/contexte.ts';
	import FormScenario from '#lib/lab/FormScenario.svelte';
	import IncidentSimule from '#lib/lab/IncidentSimule.svelte';
	import Lancement from '#lib/lab/Lancement.svelte';
	import RecusSimules from '#lib/lab/RecusSimules.svelte';
	import ResultatImpact from '#lib/lab/ResultatImpact.svelte';
	import Onglets from '#lib/rappel/centre/kit/Onglets.svelte';
	import { tick } from 'svelte';

	const lab = lireLab();
	const f = $derived(lab.form);
	let onglet = $state('impact');
	const impact = $derived(lab.impact?.resultat);
	const incident = $derived(Object.values(lab.registre.incidents).at(-1));
	// After a launch, the result is the next thing to read: bring it into view.
	async function montrer() {
		if (!lab.impact) return;
		onglet = 'impact';
		await tick();
		document.getElementById('t-resultat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

<header class="vue-tete">
	<p class="etiquette">Mode avancé · <span class="synthetique">Simulation synthétique</span></p>
	<h1>Studio de scénarios</h1>
	<p class="chapeau">Rejouez une décision sur des milliers de réponses générées, avec les vraies fonctions du moteur Rappel.</p>
</header>

<section class="bloc" aria-labelledby="t-cas">
	<h2 id="t-cas">1. Choisir un cas</h2>
	<Cas {lab} />
</section>

<section class="bloc" aria-labelledby="t-scenario">
	<h2 id="t-scenario">2. Le scénario</h2>
	<p class="phrase">
		<b>{f.sujet || 'Sujet à définir'}</b> : {f.originale} → <b>{f.corrigee}</b> {f.unite},
		{f.nature === 'correction' ? 'une correction (la valeur décidée a toujours été vraie)' : f.effetManquant ? 'un changement sans date d’effet connue' : 'un changement de règle'}
		· {f.sources.length} source{f.sources.length > 1 ? 's' : ''}{f.exceptions.length ? ` · ${f.exceptions.length} exception(s)` : ''}.
	</p>
	<Chronologie {lab} />
	<details>
		<summary>Personnaliser le scénario</summary>
		<FormScenario {lab} />
	</details>
</section>

<section class="bloc" aria-labelledby="t-lancer">
	<h2 id="t-lancer">3. Générer et lancer</h2>
	<Lancement {lab} onlance={montrer} />
</section>

{#if impact}
	<section class="bloc" aria-labelledby="t-resultat">
		<h2 id="t-resultat" class="ancre">4. Résultat</h2>
		<Onglets libelle="Résultat de la simulation" bind:actif={onglet} onglets={[
			{ id: 'impact', libelle: 'Impact' },
			{ id: 'recus', libelle: 'Reçus', compte: impact.recus.length },
			{ id: 'incident', libelle: 'Incident simulé', compte: incident ? Object.keys(incident.corrections).length : 0 }
		]}>
			{#snippet children(actif)}
				{#if actif === 'impact'}<ResultatImpact {lab} />
				{:else if actif === 'recus'}<RecusSimules {lab} />
				{:else}<IncidentSimule {lab} />{/if}
			{/snippet}
		</Onglets>
	</section>
{/if}

<style>
	.phrase { margin: 0 0 0.8rem; }
	.ancre { scroll-margin-top: 6rem; }
</style>
