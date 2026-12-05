<script lang="ts">
	import Audit from '#lib/lab/Audit.svelte';
	import { lireLab } from '#lib/lab/contexte.ts';
	import Regressions from '#lib/lab/Regressions.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';

	const lab = lireLab();
</script>

<header class="vue-tete">
	<p class="etiquette">Mode avancé · confiance</p>
	<h1>Confiance et audit</h1>
	<p class="chapeau">Les garde-fous de Rappel, vérifiés devant vous : cas de régression aux résultats attendus écrits à la main, et journal de chaque action.</p>
</header>

<section class="bloc" aria-labelledby="t-reg"><h2 id="t-reg">Régressions</h2><Regressions corpus={lab.corpus} /></section>
<section class="bloc" aria-labelledby="t-audit">
	<div class="bloc-tete"><h2 id="t-audit">Journal d’audit</h2><span class="synthetique">Simulation</span></div>
	<Audit journal={lab.registre.journal} />
</section>
<section class="bloc" aria-labelledby="t-ia">
	<h2 id="t-ia">Qualité IA et confidentialité</h2>
	<Etat genre="vide" titre="Centre qualité IA et inspecteur de confidentialité : en cours d’intégration">
		<p class="discret-texte">Ils montreront les validations des sorties IA et la requête exacte envoyée au modèle.</p>
	</Etat>
</section>
