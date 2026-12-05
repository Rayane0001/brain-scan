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
			erreur = "L'appel a échoué : le serveur est injoignable ou sa réponse est illisible.";
		}
	}
</script>

<svelte:head><title>Connecter une IA · Brain Scan</title></svelte:head>

<main class="ui">
	<a class="bouton discret retour" href="/scan">Retour au cerveau</a>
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
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
	<pre tabindex="0" aria-label="Appel à copier">{extrait}</pre>
	<div class="actions">
		<button onclick={copier}>{copie ? 'Copié' : 'Copier'}</button>
		<button class="discret" onclick={essayer}>Essayer ici</button>
	</div>
	{#if erreur}<p role="alert">{erreur}</p>{/if}
	{#if resultat}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
		<pre tabindex="0" aria-label="Réponse">{resultat}</pre>
	{/if}

	<h2>Les trois adresses de cette vue</h2>
	<dl>
		<dt><code>GET {racine}/rechercher?q=…</code></dt>
		<dd>Une question en clair. Rend le fait trouvé, sa valeur et sa source, ou le refus.</dd>
		<dt><code>GET {racine}/faits/&lt;identifiant&gt;</code></dt>
		<dd>Un fait précis, par son identifiant.</dd>
		<dt><code>MCP {page.url.origin}/mcp/{vue.id}</code></dt>
		<dd>Pour un agent compatible MCP : il reçoit les outils <code>rechercher</code> et <code>lire_fait</code>, avec les mêmes refus.</dd>
	</dl>
	<p class="trace">
		Lecture seule. Les vues de démonstration sont publiques ; une vue privée demande le jeton d'accès
		(<code>Authorization: Bearer …</code>). Un appel extérieur ne laisse pas encore de reçu : seul l'assistant intégré en garde un.
	</p>
</main>

<style>
	main {
		max-width: 46rem;
		margin: 0 auto;
		padding: 1.2rem 1rem 3rem;
	}
	h1 {
		margin: 1.2rem 0 0.4rem;
		font-size: clamp(2rem, 6vw, 3.2rem);
		line-height: 1.05;
		letter-spacing: -0.02em;
		color: var(--accord);
	}
	.chapo {
		max-width: 38rem;
		margin: 0;
		font-size: 1.15rem;
	}
	h2 {
		margin: 2.2rem 0 0.7rem;
		font: 700 0.8rem/1.2 var(--mono);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accord);
	}
	.vues {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.6rem;
	}
	.vues button {
		display: block;
		width: 100%;
		padding: 0.8rem 0.9rem;
		font: inherit;
		text-align: left;
		color: var(--encre);
		background: var(--surface);
		border-top: 4px solid var(--surface-2);
	}
	.vues button[aria-pressed='true'] {
		border-top-color: var(--accord);
		box-shadow: inset 0 0 0 1px var(--accord);
	}
	.vues strong,
	.vues span {
		display: block;
	}
	.vues strong {
		font-size: 1.05rem;
	}
	.vues span {
		margin-top: 0.2rem;
		color: var(--discret);
	}
	pre {
		margin: 0;
		padding: 0.9rem 1rem;
		overflow-x: auto;
		font: 0.85rem/1.5 var(--mono);
		background: var(--surface);
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		margin: 0.6rem 0;
	}
	code {
		font: 0.85rem var(--mono);
		overflow-wrap: anywhere;
	}
	dd {
		margin: 0.2rem 0 0.8rem;
		color: var(--discret);
	}
	.trace {
		margin-top: 1.5rem;
	}
</style>
