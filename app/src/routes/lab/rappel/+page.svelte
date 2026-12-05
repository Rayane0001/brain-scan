<script lang="ts">
	import '#lib/lab/lab.css';
	import { Lab } from '#lib/lab/lab.svelte.ts';
	import ScenarioPanneau from '#lib/lab/Scenario.svelte';
	import SynthesePanneau from '#lib/lab/Synthese.svelte';
	import ImpactPanneau from '#lib/lab/Impact.svelte';
	import IAPanneau from '#lib/lab/IA.svelte';
	import WorkflowPanneau from '#lib/lab/Workflow.svelte';
	import PerformancePanneau from '#lib/lab/Performance.svelte';
	import RegressionsPanneau from '#lib/lab/Regressions.svelte';

	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lab = $derived(new Lab(data.corpus));
</script>

<svelte:head><title>Lab Rappel · Brain Scan</title></svelte:head>

<main class="lab">
	<h1>Lab Rappel</h1>
	<p class="note">Banc de validation développeur : chaque panneau exécute les vraies fonctions Rappel du moteur et le vrai endpoint IA.</p>
	<ScenarioPanneau {lab} />
	<SynthesePanneau {lab} />
	<ImpactPanneau {lab} />
	<IAPanneau corpus={data.corpus} />
	<WorkflowPanneau {lab} />
	<PerformancePanneau {lab} />
	<RegressionsPanneau corpus={data.corpus} />
</main>
