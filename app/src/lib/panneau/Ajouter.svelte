<script lang="ts">
	import { DES_DOCUMENTS, type TypeNoeud } from '@brainscan/moteur/types.ts';
	import { TYPES } from './types-noeud.ts';
	import type { Session } from './session.svelte.ts';

	// Add what the documents do not say on their own: a role, a market, a product... Its links are proposed, never forced.
	let { session }: { session: Session } = $props();

	const choix = (Object.keys(TYPES) as TypeNoeud[]).filter((t) => !DES_DOCUMENTS.includes(t));
</script>

<section aria-labelledby="titre-ajouter">
	<h2 class="etiquette" id="titre-ajouter">Ajouter au cerveau</h2>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			const champs = new FormData(e.currentTarget);
			session.ajouter(String(champs.get('type')) as TypeNoeud, String(champs.get('nom')));
			e.currentTarget.reset();
		}}
	>
		<label for="type-noeud">Type</label>
		<select id="type-noeud" name="type">
			{#each choix as t (t)}<option value={t}>{TYPES[t]}</option>{/each}
		</select>
		<label for="nom-noeud">Nom</label>
		<div class="champ">
			<input id="nom-noeud" name="nom" required pattern=".*\S.*" maxlength="80" placeholder="ex. Responsable paie, Marché PME" />
			<button>Ajouter</button>
		</div>
		<p class="trace">Les liens avec l'existant sont proposés d'après les mots partagés ; vous validez chacun.</p>
	</form>
</section>

<style>
	form {
		display: grid;
		gap: 0.3rem;
		margin-top: 0.6rem;
	}
	.trace {
		margin: 0.2rem 0 0;
	}
</style>
