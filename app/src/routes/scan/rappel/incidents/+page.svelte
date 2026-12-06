<script lang="ts">
	import { page } from '$app/state';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import ChoixIncident from '#lib/rappel/centre/ChoixIncident.svelte';
	import Incident from '#lib/rappel/centre/Incident.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';

	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url));
</script>

<header class="vue-tete"><h1>Incidents</h1></header>
<ChoixIncident />
{#if incident}
	{#key incident.id}<Incident {incident} {session} />{/key}
{:else}
	<Etat genre="vide" titre={page.url.searchParams.has('incident') ? 'Incident absent de cette session' : 'Aucun incident sélectionné'} />
{/if}
