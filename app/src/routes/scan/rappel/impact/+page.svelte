<script lang="ts">
	import { page } from '$app/state';
	import { grapheImpact } from '@brainscan/moteur/rappel/index.ts';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { lien } from '#lib/rappel/centre/bandeau.svelte.ts';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import ChoixIncident from '#lib/rappel/centre/ChoixIncident.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import Metrique from '#lib/rappel/centre/kit/Metrique.svelte';
	import { CLASSEMENTS, ORDRE_CLASSEMENTS } from '#lib/rappel/centre/libelles.ts';

	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url));
	const graphe = $derived(incident ? grapheImpact(incident.impact, { ...session.donnees, liens: session.liens, noeuds: session.noeuds }, { maxGroupes: 12 }) : null);
</script>

<header class="vue-tete"><h1>Analyse d’impact</h1></header>
<ChoixIncident />
{#if incident}
	<div class="metriques">
		<Metrique valeur={incident.impact.pages.length} libelle="Pages affectées" />
		<Metrique valeur={incident.impact.destinataires.length} libelle="Destinataires uniques" />
		{#each ORDRE_CLASSEMENTS as classe (classe)}
			<Metrique valeur={incident.impact.compteurs[classe]} libelle={CLASSEMENTS[classe].texte} ton={CLASSEMENTS[classe].ton}
				href={lien('/scan/rappel/recus', page.url, { incident: incident.id, classement: classe })} />
		{/each}
		<Metrique valeur={incident.impact.compteurs.doublons} libelle="Doublons" />
	</div>
	<section class="bloc" aria-labelledby="sources">
		<h2 id="sources">Pages à vérifier</h2>
		{#each incident.impact.pages as p (p.section)}
			{@const section = session.donnees.sections.find((s) => s.id === p.section)}
			<div class="ligne">
				<div>{#if section}<a href={section.url}>{section.titre}</a>{:else}<strong>{p.page} · Source à retrouver</strong>{/if}
					<blockquote>{p.citation}</blockquote>
				</div>
			</div>
		{:else}<p>Aucune page affectée.</p>{/each}
	</section>
	{#if graphe}
		<section class="bloc" aria-labelledby="dependances">
			<h2 id="dependances">Liens d’impact</h2>
			<ul>
				{#each graphe.liens as l (l.source + ':' + l.cible + ':' + l.nature)}
					<li class="ligne">{graphe.noeuds.find((n) => n.id === l.source)?.libelle} → {graphe.noeuds.find((n) => n.id === l.cible)?.libelle}</li>
				{/each}
			</ul>
		</section>
	{/if}
{:else}
	<Etat genre="vide" titre="Aucune décision à analyser" />
{/if}
