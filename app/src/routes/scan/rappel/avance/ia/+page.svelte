<script lang="ts">
	import IA from '#lib/lab/IA.svelte';
	import { lireLab } from '#lib/lab/contexte.ts';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';

	const lab = lireLab();
</script>

<header class="vue-tete">
	<p class="etiquette">Mode avancé · intelligence artificielle</p>
	<h1>Bac à sable IA</h1>
	<p class="chapeau">Le vrai endpoint de rédaction : le serveur construit le contexte depuis le cerveau publié, aucun destinataire n’est envoyé, et toute sortie passe par le validateur du moteur.</p>
</header>
<section class="bloc" aria-label="Endpoint de rédaction"><IA corpus={lab.corpus} /></section>
<section class="bloc" aria-labelledby="t-insp">
	<h2 id="t-insp">Inspecteur de confidentialité et centre qualité</h2>
	<Etat genre="vide" titre="En cours d’intégration"><p class="discret-texte">Rapport d’incident IA, inspection de la requête exacte et taux de rejet arriveront ici.</p></Etat>
</section>
