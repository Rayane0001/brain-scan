<script lang="ts">
	import IA from '#lib/lab/IA.svelte';
	import { lireLab } from '#lib/lab/contexte.ts';
	import { RapportIncident } from '#lib/rappel/ia/index.ts';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import { page } from '$app/state';
	import { lien } from '#lib/rappel/centre/bandeau.svelte.ts';

	const lab = lireLab();
	const incident = $derived(Object.values(lab.registre.incidents).at(-1));
	const corpus = $derived(page.url.searchParams.get('corpus') ?? page.data.cerveau ?? 'nordia');
	const vue = $derived(page.url.searchParams.get('vue'));
</script>

<header class="vue-tete"><h1>Bac à sable IA</h1></header>
<section class="bloc" aria-label="Endpoint de rédaction"><IA corpus={lab.corpus} /></section>
<section class="bloc" aria-label="Rapport et confidentialité">
	{#if incident && lab.scenario}
		{#key incident.id}
			<RapportIncident {incident} donnees={lab.scenario.donnees} recus={incident.impact.recus.map((r) => r.recu)}
				{corpus} {vue} avance />
		{/key}
	{:else}
		<Etat genre="vide" titre="Rapport d’incident et inspecteur de confidentialité">
			<a href={lien('/scan/rappel/avance/scenarios', page.url)}>Lancer un scénario pour ouvrir son rapport</a>
		</Etat>
	{/if}
</section>
