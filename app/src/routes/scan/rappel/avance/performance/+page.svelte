<script lang="ts">
	import { lireLab } from '#lib/lab/contexte.ts';
	import PerformanceRappel from '#lib/rappel/performance/PerformanceRappel.svelte';

	const lab = lireLab();
</script>

<header class="vue-tete">
	<p class="etiquette">Mode avancé · <span class="synthetique">Mesures en direct</span></p>
	<h1>Performance</h1>
	<p class="chapeau">Génération, index et analyse d’impact, exécutés plusieurs fois dans ce navigateur : médiane et P95, sans chiffre recopié.</p>
</header>
<section class="bloc" aria-label="Banc de mesure"><PerformanceRappel {lab} /></section>
