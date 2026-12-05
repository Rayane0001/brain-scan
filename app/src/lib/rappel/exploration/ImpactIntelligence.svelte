<script lang="ts">
	import './exploration.css';
	import { analyses, avantApres } from './affichage.ts';
	import Analyses from './Analyses.svelte';
	import AvantApres from './AvantApres.svelte';
	import GrapheImpact from './GrapheImpact.svelte';
	import Provenance from './Provenance.svelte';
	import { incidentActif, LIBELLES, type SourceRappel } from './source.ts';

	let { source, incident: idIncident = null }: { source: SourceRappel; incident?: string | null } = $props();
	const incident = $derived(incidentActif(source, idIncident));
	const sujet = $derived(incident ? source.donnees.faits.find((f) => f.id === incident.fait)?.sujet ?? incident.fait : '');
</script>

<section class="ui exploration" aria-labelledby="impact-titre">
	<div class="entete">
		<div>
			<p class="etiquette">Analyse d’impact</p>
			<h2 id="impact-titre">{incident ? sujet : 'Aucun incident'}</h2>
		</div>
		<Provenance {source} />
	</div>
	{#if !incident}
		<p class="vide">Tranchez une contradiction pour voir qui a reçu quoi, et ce qu’il faut réparer.</p>
	{:else}
		<AvantApres donnees={avantApres(incident, source.donnees)} />
		<h3>D’où vient l’erreur, et jusqu’où elle est allée</h3>
		<GrapheImpact {incident} {source} />
		<h3>Analyse</h3>
		<Analyses analyses={analyses(incident, source.donnees, (c) => LIBELLES[c].court)} />
	{/if}
</section>
