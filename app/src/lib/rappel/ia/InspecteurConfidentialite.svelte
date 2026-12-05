<script lang="ts">
	import type { RequeteIA } from '#lib/server/rappel/fournisseur.ts';
	import type { Fournisseur } from './client.ts';

	let { requete, fournisseur, nomsSensibles = [] }: {
		requete: RequeteIA; fournisseur: Fournisseur;
		/** Recipient names known to the session: the inspector proves none of them is in what the model receives. */
		nomsSensibles?: readonly string[];
	} = $props();
	const fuites = $derived(nomsSensibles.filter((n) => n.trim() && (requete.utilisateur.includes(n) || requete.systeme.includes(n))));
	const donnees = $derived.by(() => {
		try {
			return JSON.stringify(JSON.parse(requete.utilisateur), null, 2);
		} catch {
			return requete.utilisateur;
		}
	});
</script>

<section class="inspecteur" aria-label="Inspecteur de confidentialité">
	<header>
		<h3>Ce que le modèle reçoit</h3>
		<p>
			Usage <code>{requete.but}</code> · {fournisseur ? `${fournisseur.nom} · ${fournisseur.modele}` : 'aucun fournisseur : rien n’est envoyé'}
			· au plus {requete.maxTokens} jetons en réponse
		</p>
	</header>
	<p class="preuve" class:alerte={fuites.length > 0} data-testid="inspecteur-noms">
		{#if fuites.length}
			{fuites.length} nom{fuites.length > 1 ? 's' : ''} de destinataire présent{fuites.length > 1 ? 's' : ''} dans la requête
		{:else}
			Aucun nom de destinataire parmi les {nomsSensibles.length} connus de la session.
		{/if}
		Ni en-tête ni clé ne sont affichés : ils ne quittent pas le serveur.
	</p>
	<details open>
		<summary>Données envoyées</summary>
		<pre>{donnees}</pre>
	</details>
	<details>
		<summary>Consignes système</summary>
		<pre>{requete.systeme}</pre>
	</details>
	<details>
		<summary>Schéma de réponse imposé</summary>
		<pre>{JSON.stringify(requete.schema, null, 2)}</pre>
	</details>
</section>

<style>
	.inspecteur { display: grid; gap: 0.6rem; padding: 1rem; border: 1px solid var(--surface-2); border-radius: var(--rayon); background: var(--fond); }
	h3 { margin: 0; font: 600 0.95rem var(--police-titre); }
	header p { margin: 0.25rem 0 0; color: var(--neutre); font-size: 0.85rem; }
	.preuve { margin: 0; font-size: 0.85rem; color: var(--accord); }
	.alerte { color: var(--conflit); font-weight: 600; }
	summary { cursor: pointer; color: var(--neutre); font-size: 0.85rem; }
	pre {
		max-height: 18rem; overflow: auto; margin: 0.4rem 0 0; padding: 0.75rem; border-radius: calc(var(--rayon) / 2);
		background: var(--surface); font: 0.75rem/1.5 var(--police-code); white-space: pre-wrap; word-break: break-word;
	}
</style>
