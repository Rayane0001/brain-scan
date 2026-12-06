<script lang="ts">
	import { cerveau } from '@brainscan/moteur/donnees.ts';
	import { page } from '$app/state';
	import Langue from '#lib/Langue.svelte';
	import { l, t } from '#lib/traduire.ts';

	// The brain the visitor came from (?corpus=, the fictive demo when absent): its views, and addresses that name it.
	const nom = page.url.searchParams.get('corpus') ?? 'nordia';
	const donnees = cerveau(nom);
	if (!donnees) throw new Error(`Connecter : cerveau inconnu « ${nom} »`);
	const retour = l(nom === 'nordia' ? '/scan' : `/scan?corpus=${nom}`);

	// Plug any assistant or agent on a part of the brain: pick a view, copy one call, try it here.
	const domaine = (id: string) => donnees.noeuds.find((n) => n.id === id)?.domaine ?? '';
	const vues = donnees.vues.map((v) => ({
		...v,
		faits: donnees.faits.filter((f) => v.domaines.includes(domaine(f.id)))
	}));

	let choisie = $state(vues[0].id);
	let resultat = $state<string | null>(null);
	let erreur = $state<string | null>(null);
	// The text last copied: its button says so.
	let copie = $state<string | null>(null);
	let outils = $state.raw<{ name: string; description: string }[] | null>(null);
	// What an agent reads back when it asks the example question through MCP.
	let recu = $state<string | null>(null);

	const vue = $derived(vues.find((v) => v.id === choisie) ?? vues[0]);
	const racine = $derived(`${page.url.origin}/api/v1/vues/${vue.id}`);
	const chemin = $derived(`/api/v1/vues/${vue.id}/rechercher?corpus=${nom}&q=${encodeURIComponent(vue.faits[0]?.sujet ?? '')}`);
	const extrait = $derived(`curl "${page.url.origin}${chemin}"`);
	const mcp = $derived(`${page.url.origin}/mcp/${vue.id}?corpus=${nom}`);
	// The two usual ways to declare a remote MCP server; syntax read in the Claude Code documentation (see CREDITS.md).
	const commande = $derived(`claude mcp add --transport http brain-scan ${mcp}`);
	const config = $derived(JSON.stringify({ mcpServers: { 'brain-scan': { type: 'http', url: mcp } } }, null, 2));

	function choisir(id: string) {
		choisie = id;
		resultat = erreur = copie = outils = recu = null;
	}

	async function copier(texte: string) {
		erreur = null;
		try {
			await navigator.clipboard.writeText(texte);
			copie = texte;
		} catch {
			erreur = "Le navigateur a refusé l'accès au presse-papiers : sélectionnez la ligne à la main.";
		}
	}

	// A refusal by the server (too many calls, unknown view) is told apart from a server that does not answer.
	const echec = (e: unknown) =>
		e instanceof Error && e.message === '429'
			? "Trop d'appels en une minute : réessayez dans un instant."
			: e instanceof Error && /^\d+$/.test(e.message)
				? `Le serveur a refusé l'appel (erreur ${e.message}).`
				: "L'appel a échoué : le serveur est injoignable ou sa réponse est illisible.";

	async function essayer() {
		erreur = null;
		try {
			const reponse = await fetch(chemin);
			if (!reponse.ok) throw new Error(String(reponse.status));
			resultat = JSON.stringify(await reponse.json(), null, 2);
		} catch (e) {
			erreur = echec(e);
		}
	}

	async function appelMcp<T>(method: string, params?: object): Promise<T> {
		const reponse = await fetch(mcp, {
			method: 'POST',
			headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
		});
		if (!reponse.ok) throw new Error(String(reponse.status));
		return ((await reponse.json()) as { result: T }).result;
	}

	// What an agent does first when it connects: ask the door which tools it offers.
	async function lister() {
		erreur = null;
		try {
			outils = (await appelMcp<{ tools: typeof outils }>('tools/list')).tools;
		} catch (e) {
			erreur = echec(e);
		}
	}

	// Then what it does all day: call a tool. The text shown is word for word what the agent receives.
	async function interroger() {
		erreur = null;
		try {
			const { content } = await appelMcp<{ content: { text: string }[] }>('tools/call', {
				name: 'rechercher',
				arguments: { question: `${vue.faits[0]?.sujet ?? ''} ?` }
			});
			recu = content[0].text;
		} catch (e) {
			erreur = echec(e);
		}
	}
</script>

<svelte:head><title>{t('Connecter une IA', 'Connect an AI')} · Brain Scan</title></svelte:head>

<main class="ui">
	<div class="haut">
		<a class="bouton discret retour" href={retour}>{t('Retour au cerveau', 'Back to the brain')}</a>
		<Langue />
	</div>
	<h1>{t('Connecter une IA', 'Connect an AI')}</h1>
	<p class="chapo">
		{t('Toute IA branchée ici reçoit la valeur avec sa source. Si les pages se contredisent, elle reçoit un refus.', 'Any AI plugged in here receives the value with its source. If the pages contradict each other, it receives a refusal.')}
	</p>

	<h2>1. {t("Choisir ce que l'IA peut lire", 'Choose what the AI can read')}</h2>
	<ul class="vues">
		{#each vues as v (v.id)}
			<li>
				<button aria-pressed={v.id === vue.id} onclick={() => choisir(v.id)}>
					<strong>{v.nom}</strong>
					<span>{v.faits.length} {t('fait', 'fact')}{v.faits.length > 1 ? 's' : ''} · {v.domaines.join(', ')}</span>
				</button>
			</li>
		{/each}
	</ul>

	<h2>2. {t("Copier l'appel", 'Copy the call')}</h2>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
	<pre tabindex="0" aria-label={t('Appel à copier', 'Call to copy')}>{extrait}</pre>
	<div class="actions">
		<button onclick={() => copier(extrait)}>{copie === extrait ? t('Copié', 'Copied') : t('Copier', 'Copy')}</button>
		<button class="discret" onclick={essayer}>{t('Essayer ici', 'Try it here')}</button>
	</div>
	{#if erreur}<p role="alert">{erreur}</p>{/if}
	{#if resultat}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
		<pre tabindex="0" aria-label={t('Réponse', 'Answer')}>{resultat}</pre>
	{/if}

	<h2>3. {t('Ou brancher un agent par MCP', 'Or plug in an agent over MCP')}</h2>
	<p>{t("Un agent qui parle le protocole MCP découvre seul ce qu'il peut demander. Il lui suffit de cette adresse :", 'An agent that speaks the MCP protocol finds out by itself what it can ask. This address is all it needs:')}</p>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
	<pre tabindex="0" aria-label={t('Adresse MCP', 'MCP address')}>{mcp}</pre>
	<div class="actions">
		<button class="discret" onclick={() => copier(mcp)}>{copie === mcp ? t('Copiée', 'Copied') : t("Copier l'adresse", 'Copy the address')}</button>
		<button class="discret" onclick={lister}>{t('Lister ses outils', 'List its tools')}</button>
		<button class="discret" onclick={interroger}>{t('Interroger comme un agent', 'Query like an agent')}</button>
	</div>
	{#if outils}
		<dl aria-label={t('Outils MCP', 'MCP tools')}>
			{#each outils as outil (outil.name)}
				<dt><code>{outil.name}</code></dt>
				<dd>{outil.description}</dd>
			{/each}
		</dl>
	{/if}
	{#if recu}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
		<pre class="recu" tabindex="0" aria-label={t("Ce que l'agent reçoit", 'What the agent receives')}>{recu}</pre>
	{/if}

	<h3>{t('Dans Claude Code, une commande', 'In Claude Code, one command')}</h3>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
	<pre tabindex="0" aria-label={t('Commande Claude Code', 'Claude Code command')}>{commande}</pre>
	<div class="actions">
		<button class="discret" onclick={() => copier(commande)}>{copie === commande ? t('Copiée', 'Copied') : t('Copier la commande', 'Copy the command')}</button>
	</div>
	<h3>{t('Dans un fichier', 'In a file named')} <code>.mcp.json</code></h3>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a block that scrolls sideways must be reachable from the keyboard) -->
	<pre tabindex="0" aria-label={t('Configuration MCP', 'MCP configuration')}>{config}</pre>
	<div class="actions">
		<button class="discret" onclick={() => copier(config)}>{copie === config ? t('Copiée', 'Copied') : t('Copier la configuration', 'Copy the configuration')}</button>
	</div>
	<p class="trace">{t('Transport « Streamable HTTP », révision 2026-07-28 du protocole et clients 2025.', 'Transport: “Streamable HTTP”, revision 2026-07-28 of the protocol and 2025 clients.')}</p>

	<h2>{t('Les trois adresses de cette partie du cerveau', 'The three addresses of this part of the brain')}</h2>
	<dl>
		<dt><code>GET {racine}/rechercher?q=…</code></dt>
		<dd>{t("Une question en clair. Rend le fait trouvé, sa valeur et sa source, ou le refus avec l'équipe qui doit choisir.", 'A question in plain words. Returns the fact found, its value and its source, or the refusal with the team that must choose.')}</dd>
		<dt><code>GET {racine}/faits/&lt;identifiant&gt;</code></dt>
		<dd>{t('Un fait précis, par son identifiant.', 'One given fact, by its identifier.')}</dd>
		<dt><code>MCP {page.url.origin}/mcp/{vue.id}</code></dt>
		<dd>{t('Pour un agent compatible MCP : il reçoit les outils', 'For an MCP-compatible agent: it receives the tools')} <code>rechercher</code> {t('et', 'and')} <code>lire_fait</code>, {t('avec les mêmes refus.', 'with the same refusals.')}</dd>
	</dl>
	<p class="trace">
		{t("Lecture seule. Les vues de démonstration sont publiques ; une vue privée demande le jeton d'accès", 'Read only. The demonstration views are public; a private view requires the access token')}
		(<code>Authorization: Bearer …</code>). {t("Un appel extérieur ne laisse pas encore de reçu : seul l'assistant intégré en garde un.", 'An outside call leaves no receipt yet: only the built-in assistant keeps one.')}
	</p>
</main>

<style>
	.haut {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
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
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.6rem 0;
	}
	h3 {
		margin: 1.4rem 0 0.5rem;
		font: 600 1rem/1.3 var(--mono);
	}
	/* Prose an agent reads: it wraps instead of scrolling sideways. */
	.recu {
		white-space: pre-wrap;
		border-top: 4px solid var(--conflit);
	}
	code {
		font: 0.85rem var(--mono);
		overflow-wrap: anywhere;
	}
	dd {
		margin: 0.2rem 0 0.8rem;
		color: var(--discret);
	}
	main > p {
		max-width: 38rem;
	}
	dl + .trace {
		margin-top: 1.5rem;
	}
</style>
