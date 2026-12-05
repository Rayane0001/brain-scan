<script lang="ts">
	import { page } from '$app/state';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { lien } from '#lib/rappel/centre/bandeau.svelte.ts';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import Metrique from '#lib/rappel/centre/kit/Metrique.svelte';
	import { prochaineAction, cycleIncident } from '#lib/rappel/centre/cycle.ts';

	const session = lireSession();
	const ouverts = $derived(session.incidentsActifs.filter((i) => i.statut === 'ouvert'));
	const dernier = $derived(ouverts.at(-1) ?? session.incidentsActifs.at(-1));
</script>

<header class="vue-tete">
	<h1>Vue d’ensemble</h1>
	<p class="chapeau">Suivez les décisions et les réparations de votre session Brain Scan.</p>
</header>
<div class="metriques">
	<Metrique valeur={ouverts.length} libelle="Incidents ouverts" ton="conflit" href={lien('/scan/rappel/incidents', page.url)} />
	<Metrique valeur={session.incidents.filter((i) => i.statut === 'clos').length} libelle="Incidents clos" href={lien('/scan/rappel/incidents', page.url)} />
	<Metrique valeur={session.recus.length} libelle="Reçus de réponse" href={lien('/scan/rappel/recus', page.url, { incident: null })} />
</div>
{#if dernier}
	<section class="bloc" aria-labelledby="priorite">
		<h2 id="priorite">{session.faits.find((f) => f.id === dernier.fait)?.sujet ?? dernier.fait}</h2>
		<p>{prochaineAction(dernier, cycleIncident(dernier, session.registre, session.verification(dernier.id).some((v) => v.ok) && session.verification(dernier.id).every((v) => v.ok)))}</p>
		<a class="bouton" href={lien('/scan/rappel/incidents', page.url, { incident: dernier.id })}>Ouvrir l’incident</a>
	</section>
{:else}
	<Etat genre="vide" titre="Aucun incident dans cette session">
		<a href={lien('/scan', page.url, { incident: null })}>Trancher une contradiction dans Brain Scan</a>
	</Etat>
{/if}
