<script lang="ts">
	import Audit from '#lib/lab/Audit.svelte';
	import { lireLab } from '#lib/lab/contexte.ts';
	import Regressions from '#lib/lab/Regressions.svelte';
	import { QualiteIA } from '#lib/rappel/ia/index.ts';

	const lab = lireLab();
</script>

<header class="vue-tete"><h1>Confiance et audit</h1></header>
<section class="bloc" aria-labelledby="t-reg"><h2 id="t-reg">Régressions</h2><Regressions corpus={lab.corpus} /></section>
<section class="bloc" aria-labelledby="t-audit">
	<h2 id="t-audit">Journal d’audit</h2>
	<Audit journal={lab.registre.journal} />
</section>
<section class="bloc" aria-label="Qualité IA"><QualiteIA donnees={lab.corpus} /></section>
