<script lang="ts">
	import Badge from '#lib/rappel/centre/kit/Badge.svelte';
	import Metrique from '#lib/rappel/centre/kit/Metrique.svelte';
	import { CLASSEMENTS, ORDRE_CLASSEMENTS } from '#lib/rappel/centre/libelles.ts';
	import type { Lab } from './lab.svelte.ts';

	// Every figure is the engine's analyserImpact output on the simulated receipts.
	let { lab }: { lab: Lab } = $props();
	const impact = $derived(lab.impact?.resultat);
</script>

{#if impact}
	<div class="metriques" data-testid="impact-chiffres">
		<Metrique valeur={impact.compteurs.errone} libelle="Réponses à corriger" ton="conflit" testid="recus-affectes" />
		<Metrique valeur={impact.destinataires.length} libelle="Destinataires uniques" testid="destinataires-uniques" />
		<Metrique valeur={impact.pages.length} libelle="Pages à corriger" ton="reparer" testid="pages-affectees" />
		<Metrique valeur={impact.recus.length} libelle="Réponses analysées" ton="neutre" detail="Décision v{impact.version}" />
	</div>
	<h3 class="sous-titre">Classement des réponses</h3>
	<ul class="classements">
		{#each ORDRE_CLASSEMENTS as c (c)}
			<li data-testid="compte-{c}" data-n={impact.compteurs[c]}><Badge libelle={CLASSEMENTS[c]} compte={impact.compteurs[c]} /></li>
		{/each}
		<li data-testid="compte-doublons" data-n={impact.compteurs.doublons}><span class="doublons">Doublons écartés <b>{impact.compteurs.doublons.toLocaleString('fr-FR')}</b></span></li>
	</ul>
	{#if impact.pages.length}
		<h3 class="sous-titre">Pages qui portent une autre valeur</h3>
		<ul class="pages">
			{#each impact.pages as p (p.section)}
				<li>
					<b>{p.page}</b>{#if p.sectionInconnue}<span class="inconnue"> · page introuvable, revue manuelle</span>{/if}
					<blockquote>« {p.citation} » · {p.valeur}</blockquote>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	.sous-titre { margin: 1.2rem 0 0.6rem; font: 600 0.72rem var(--police-code); letter-spacing: 0.08em; text-transform: uppercase; color: var(--neutre); }
	.classements { display: flex; flex-wrap: wrap; gap: 0.4rem; }
	.doublons { font-size: 0.8rem; color: var(--neutre); }
	.doublons b { font-family: var(--police-code); }
	.pages { display: grid; gap: 0.6rem; }
	.pages blockquote { margin-top: 0.3rem; }
	.inconnue { color: var(--reparer); }
</style>
