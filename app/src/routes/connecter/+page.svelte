<script lang="ts">
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { page } from '$app/state';

	// Plug any assistant or agent on a part of the brain: pick a view, copy one call, try it here.
	const domaine = (id: string) => donnees.noeuds.find((n) => n.id === id)?.domaine ?? '';
	const vues = donnees.vues.map((v) => ({
		...v,
		faits: donnees.faits.filter((f) => v.domaines.includes(domaine(f.id)))
	}));

	let choisie = $state(vues[0].id);
	let resultat = $state<string | null>(null);
	let erreur = $state<string | null>(null);
	let copie = $state(false);

	const vue = $derived(vues.find((v) => v.id === choisie) ?? vues[0]);
	const racine = $derived(`${page.url.origin}/api/v1/vues/${vue.id}`);
	const chemin = $derived(`/api/v1/vues/${vue.id}/rechercher?q=${encodeURIComponent(vue.faits[0]?.sujet ?? '')}`);
	const extrait = $derived(`curl "${page.url.origin}${chemin}"`);

	function choisir(id: string) {
		choisie = id;
		resultat = erreur = null;
		copie = false;
	}

	async function copier() {
		erreur = null;
		try {
			await navigator.clipboard.writeText(extrait);
			copie = true;
		} catch {
			erreur = "Le navigateur a refusé l'accès au presse-papiers : sélectionnez la ligne à la main.";
		}
	}

	async function essayer() {
		erreur = null;
		try {
			const reponse = await fetch(chemin);
			resultat = JSON.stringify(await reponse.json(), null, 2);
		} catch {
			erreur = "L'appel a échoué : le serveur est injoignable.";
		}
	}
</script>

<svelte:head><title>Connecter une IA · Brain Scan</title></svelte:head>

<main>
	<a href="/">← Retour au cerveau</a>
	<h1>Connecter une IA</h1>
	<p class="chapo">
		Toute IA branchée ici reçoit la valeur avec sa source. Si les pages se contredisent, elle reçoit un refus.
	</p>

	<h2>1. Choisir une vue</h2>
	<ul class="vues">
		{#each vues as v (v.id)}
			<li>
				<button aria-pressed={v.id === vue.id} onclick={() => choisir(v.id)}>
					<strong>{v.nom}</strong>
					<span>{v.faits.length} fait{v.faits.length > 1 ? 's' : ''} · {v.domaines.join(', ')}</span>
				</button>
			</li>
		{/each}
	</ul>

	<h2>2. Copier l'appel</h2>
	<pre>{extrait}</pre>
	<div class="actions">
		<button onclick={copier}>{copie ? 'Copié' : 'Copier'}</button>
		<button class="discret" onclick={essayer}>Essayer ici</button>
	</div>
	{#if erreur}<p role="alert">{erreur}</p>{/if}
	{#if resultat}<pre aria-label="Réponse">{resultat}</pre>{/if}

	<h2>Les deux adresses de cette vue</h2>
	<dl>
		<dt><code>GET {racine}/rechercher?q=…</code></dt>
		<dd>Une question en clair. Rend le fait trouvé, sa valeur et sa source, ou le refus.</dd>
		<dt><code>GET {racine}/faits/&lt;identifiant&gt;</code></dt>
		<dd>Un fait précis, par son identifiant.</dd>
	</dl>
	<p class="note">
		Lecture seule, sans compte. Un appel extérieur ne laisse pas encore de reçu : seul l'assistant intégré en garde un.
	</p>
</main>

<style>
	main {
		--mono: ui-monospace, 'Cascadia Mono', Consolas, 'Liberation Mono', monospace;
		max-width: 46rem;
		margin: 0 auto;
		padding: 1.2rem 1rem 3rem;
		line-height: 1.5;
	}
	a {
		color: var(--jaune);
	}
	h1 {
		margin: 1rem 0 0.3rem;
		font-size: clamp(2rem, 6vw, 3.2rem);
		line-height: 1.05;
		color: var(--jaune);
	}
	.chapo {
		margin: 0;
		font-size: 1.15rem;
	}
	h2 {
		margin: 2rem 0 0.6rem;
		font: 700 0.8rem/1.2 var(--mono);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--jaune);
	}
	.vues {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	button {
		min-height: 2.75rem;
		padding: 0.5rem 0.9rem;
		font: 700 0.85rem/1.2 var(--mono);
		color: var(--fond);
		background: var(--jaune);
		border: 0;
		cursor: pointer;
	}
	button.discret,
	.vues button {
		color: var(--creme);
		background: var(--surface);
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.vues button {
		width: 100%;
		padding: 0.8rem 0.9rem;
		text-align: left;
		border-top: 4px solid var(--surface-2);
	}
	.vues button[aria-pressed='true'] {
		border-top-color: var(--jaune);
		box-shadow: inset 0 0 0 1px var(--jaune);
	}
	.vues strong,
	.vues span {
		display: block;
		font-family: system-ui, sans-serif;
	}
	.vues strong {
		font-size: 1.05rem;
	}
	.vues span {
		margin-top: 0.2rem;
		font-weight: 400;
		opacity: 0.8;
	}
	pre {
		margin: 0;
		padding: 0.9rem 1rem;
		overflow-x: auto;
		font: 0.85rem/1.5 var(--mono);
		background: var(--surface);
		border-left: 4px solid var(--jaune);
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		margin: 0.6rem 0;
	}
	[role='alert'] {
		padding-left: 0.6rem;
		border-left: 4px solid var(--rouge);
	}
	code {
		font: 0.85rem var(--mono);
		overflow-wrap: anywhere;
	}
	dd {
		margin: 0.2rem 0 0.8rem;
		opacity: 0.85;
	}
	.note {
		margin-top: 1.5rem;
		font-size: 0.9rem;
		opacity: 0.75;
	}
</style>
