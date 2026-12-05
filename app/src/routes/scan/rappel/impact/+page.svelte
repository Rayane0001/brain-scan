<script lang="ts">
	import { page } from '$app/state';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import { sourceSession } from '#lib/rappel/centre/source.ts';
	import ChoixIncident from '#lib/rappel/centre/ChoixIncident.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import { ChronologieRappel, ImpactIntelligence } from '#lib/rappel/exploration/index.ts';

	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url));
	const source = $derived(sourceSession(session));
</script>

<header class="vue-tete"><h1>Analyse d’impact</h1></header>
<ChoixIncident />
{#if incident}
	{#key incident.id}
		<ImpactIntelligence {source} incident={incident.id} />
		<ChronologieRappel {source} incident={incident.id} />
	{/key}
{:else}
	<Etat genre="vide" titre="Aucune décision à analyser" />
{/if}
