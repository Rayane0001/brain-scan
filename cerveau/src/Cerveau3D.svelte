<script lang="ts">
	import type { CibleMenu, EtatNoeud, PropsCerveau } from '@brainscan/moteur/types.ts';
	import Cerveau from './Cerveau.svelte';
	import Chercher from './Chercher.svelte';
	import Consigne from './Consigne.svelte';
	import Forme from './Forme.svelte';
	import Legende from './Legende.svelte';
	import { traducteur } from './langue.ts';
	import Menu, { type Ouvert } from './Menu.svelte';
	import type { Scene } from './scene.ts';

	// 3D brain, same props as the flat one. three.js loads in the browser only; every node is also
	// a real button laid over its neuron, so the mouse, the keyboard and the tests use the same thing.
	let { noeuds, liens, etats, selection, chemin, onde, onselect, onlien, actions, halo: haloDepart = false, differe = false }: PropsCerveau & { halo?: boolean; differe?: boolean } = $props();
	const tr = traducteur();

	let toile: HTMLCanvasElement;
	const boutons = $state<HTMLElement[]>([]);
	let scene = $state.raw<Scene | null>(null);
	let erreur = $state('');
	let liste = $state(false);
	// svelte-ignore state_referenced_locally (only the starting look: the display menu takes over)
	let halo = $state(haloDepart);
	let silhouette = $state(false);
	let trouves = $state<number | null>(null);
	// Link mode: pick a first node, then a second; the page decides what the link becomes (`onlien`).
	let relier = $state(false);
	let premier = $state<string | null>(null);
	// Focus: one node and its neighbours stay lit, the rest dims. Or only what needs a human.
	let isole = $state<string | null>(null);
	let conflitsSeuls = $state(false);
	let menu = $state<Ouvert | null>(null);
	let appui = [0, 0];

	const voisinage = $derived.by(() => {
		if (isole) return [isole, ...liens.flatMap((l) => (l.source === isole ? [l.cible] : l.cible === isole ? [l.source] : []))];
		if (conflitsSeuls) return noeuds.filter((n) => etats[n.id] === 'conflit' || etats[n.id] === 'desynchronise').map((n) => n.id);
		return null;
	});
	const allumes = $derived(voisinage && new Set(voisinage));

	function ouvrirMenu(x: number, y: number, cible: CibleMenu) {
		const propres =
			'noeud' in cible
				? [
						{ libelle: tr('Ouvrir la fiche', 'Open the sheet'), action: () => onselect(cible.noeud) },
						...(onlien ? [{ libelle: tr('Relier à un autre nœud…', 'Link to another node…'), action: () => ((relier = true), (premier = cible.noeud)) }] : []),
						isole === cible.noeud
							? { libelle: tr('Tout afficher', 'Show everything'), action: () => (isole = null) }
							: { libelle: tr('Isoler avec ses voisins', 'Isolate with its neighbours'), action: () => (isole = cible.noeud) }
					]
				: [
						{ libelle: tr(`Aller à « ${libelle(cible.source)} »`, `Go to “${libelle(cible.source)}”`), action: () => onselect(cible.source) },
						{ libelle: tr(`Aller à « ${libelle(cible.cible)} »`, `Go to “${libelle(cible.cible)}”`), action: () => onselect(cible.cible) }
					];
		const titre = 'noeud' in cible ? libelle(cible.noeud) : `${libelle(cible.source)} ↔ ${libelle(cible.cible)}`;
		menu = { x: Math.min(x, innerWidth - 230), y: Math.min(y, innerHeight - 220), titre, entrees: [...propres, ...(actions?.(cible) ?? [])] };
	}
	// A click on the canvas that did not drag the view picks the link under the pointer.
	function surToile(e: MouseEvent) {
		if (Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) > 5) return;
		const lien = scene?.lienSous(e.clientX, e.clientY);
		if (!lien) return;
		e.preventDefault();
		ouvrirMenu(e.clientX, e.clientY, lien);
	}
	function surEchap(e: KeyboardEvent) {
		if (e.key !== 'Escape') return;
		if (relier) basculerRelier();
		else if (isole) isole = null;
		// A field or an open menu owns its own Escape.
		else if (selection && !(e.target instanceof Element && e.target.closest('input, textarea, select, [popover]'))) onselect(null);
	}

	const id = $props.id();
	const nomEtat: Record<EtatNoeud, string> = { neutre: '', accorde: tr('accordé', 'settled'), conflit: tr('en conflit', 'in conflict'), desynchronise: tr('à réparer', 'to repair') };
	const libelle = (id: string) => noeuds.find((n) => n.id === id)?.libelle ?? id;

	function choisir(id: string) {
		if (!relier || !onlien) return onselect(id);
		if (premier === null) premier = id;
		else if (premier === id) premier = null;
		else {
			onlien(premier, id);
			premier = null;
			relier = false;
		}
	}
	function basculerRelier() {
		relier = !relier;
		premier = null;
	}
	// While linking, a thread runs from the first node to the pointer: the gesture shows what it is about to do.
	let cadre: HTMLElement;
	let fil = $state.raw<number[] | null>(null);
	function tendre(e: PointerEvent) {
		const depart = premier === null || liste ? undefined : boutons[noeuds.findIndex((n) => n.id === premier)];
		if (!depart) return void (fil = null);
		const [c, d] = [cadre.getBoundingClientRect(), depart.getBoundingClientRect()];
		fil = [d.left + d.width / 2 - c.left, d.top + d.height / 2 - c.top, e.clientX - c.left, e.clientY - c.top];
	}

	$effect(() => {
		let fini = false;
		let s: Scene | undefined;
		let attente: (() => void) | undefined;
		const demarrer = () => {
			attente?.();
			attente = undefined;
			import('./scene.ts')
				.then(({ creerScene }) => {
					if (fini) return;
					s = creerScene(toile, {
						reduit: matchMedia('(prefers-reduced-motion: reduce)').matches,
						petit: matchMedia('(max-width: 760px)').matches,
						oncompte: (n) => (trouves = n),
						onlent: () => (halo = false)
					});
					scene = s;
				})
				.catch((e: unknown) => {
					// No WebGL (old GPU, blocked driver): the flat SVG brain takes over, never a blank square.
					console.error(e);
					erreur = tr('Pas de 3D sur cet appareil : le cerveau est en 2D.', 'No 3D on this device: the brain is in 2D.');
				});
		};
		// `differe`: far down a page, three.js and the GPU wait until the brain is about to be seen
		// (it nears the screen, or the visitor starts scrolling). The first screen loads without them.
		if (differe) {
			const io = new IntersectionObserver(([e]) => e.isIntersecting && demarrer(), { rootMargin: '100px' });
			io.observe(toile);
			addEventListener('scroll', demarrer, { once: true, passive: true });
			attente = () => (io.disconnect(), removeEventListener('scroll', demarrer));
		} else demarrer();
		return () => {
			fini = true;
			attente?.();
			s?.detruire();
		};
	});
	$effect(() => scene?.donnees(noeuds, liens, boutons));
	$effect(() => scene?.selection(selection));
	$effect(() => scene?.etats(etats, onde));
	$effect(() => scene?.chemin([...chemin]));
	$effect(() => scene?.halo(halo));
	$effect(() => scene?.silhouette(silhouette));
	$effect(() => scene?.isoler(voisinage));
	// Linking is aiming at two nodes: the brain stops turning for as long as it lasts.
	$effect(() => {
		const s = scene;
		if (!relier || !s) return;
		s.tenir(true);
		return () => s.tenir(false);
	});
</script>

<svelte:window onkeydown={surEchap} />

<!-- svelte-ignore a11y_no_static_element_interactions (the thread only follows the pointer: the keyboard links from the same two buttons) -->
<div class="cerveau" class:pret={scene !== null} class:liste class:relier data-onde={onde} bind:this={cadre} onpointermove={relier ? tendre : undefined}>
	<!-- Links are picked on the canvas with the mouse; the keyboard reaches the same actions from each node's panel. -->
	<canvas
		bind:this={toile}
		aria-hidden="true"
		onpointerdown={(e) => (appui = [e.clientX, e.clientY])}
		onclick={surToile}
		oncontextmenu={surToile}
	></canvas>
	{#if erreur}
		<div class="plat"><Cerveau {noeuds} {liens} {etats} {selection} {chemin} {onde} {onselect} /></div>
	{/if}

	<div class="calque" role="group" aria-label={tr("Cerveau de l'entreprise", 'The company’s brain')}>
		<!-- In the list's own flow: it never covers a node. -->
		{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
		{#each noeuds as n, i (n.id)}
			{@const etat = etats[n.id] ?? 'neutre'}
			<!-- The rotation holds while a neuron is pointed at or focused, so its label never slides away. -->
			<button
				bind:this={boutons[i]}
				class="noeud {etat}"
				class:fait={n.type === 'fait'}
				class:choisi={selection === n.id}
				class:premier={premier === n.id}
				class:eteint={allumes && !allumes.has(n.id)}
				aria-pressed={relier ? premier === n.id : selection === n.id}
				onclick={() => choisir(n.id)}
				oncontextmenu={(e) => {
					e.preventDefault();
					const r = e.currentTarget.getBoundingClientRect();
					ouvrirMenu(r.left + 12, r.top + 12, { noeud: n.id });
				}}
				onpointerenter={() => scene?.tenir(true)}
				onpointerleave={() => scene?.tenir(false)}
				onfocus={() => scene?.tenir(true)}
				onblur={() => scene?.tenir(false)}
			>
				<span class="etiquette"
					><Forme {etat} />{n.libelle}{#if etat !== 'neutre'}<em>&nbsp;· {nomEtat[etat]}</em>{/if}</span
				>
			</button>
		{/each}
	</div>

	{#if fil && relier && premier !== null}
		<svg class="fil" aria-hidden="true"><line x1={fil[0]} y1={fil[1]} x2={fil[2]} y2={fil[3]} /></svg>
	{/if}
	<Consigne {relier} {liste} {trouves} premier={premier && libelle(premier)} isole={isole && libelle(isole)} onannuler={basculerRelier} />
	<div class="outils">
		<Chercher {noeuds} {onselect} />
		{#if onlien}
			<button aria-pressed={relier} onclick={basculerRelier} title={tr('Créer une relation entre deux nœuds', 'Create a relation between two nodes')}>{tr('Relier', 'Link')}</button>
		{/if}
		<button aria-pressed={liste} onclick={() => (liste = !liste)} title={tr('Tous les nœuds en liste, au clavier', 'Every node as a list, for the keyboard')}>{tr('Liste', 'List')}</button>
		<button class="affichage" popovertarget="affichage-{id}" disabled={!scene} aria-label={tr("Options d'affichage", 'Display options')} title={tr("Options d'affichage", 'Display options')}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="8" r="1.2" /><circle cx="8" cy="8" r="1.2" /><circle cx="13" cy="8" r="1.2" /></svg>
		</button>
		<div id="affichage-{id}" popover class="options">
			<label><input type="checkbox" bind:checked={halo} /> {tr('Halo néon', 'Neon glow')}</label>
			<label><input type="checkbox" bind:checked={silhouette} /> {tr('Contour du cerveau', 'Brain outline')}</label>
			<label><input type="checkbox" bind:checked={conflitsSeuls} /> {tr('Seulement ce qui demande un humain', 'Only what needs a human')}</label>
		</div>
	</div>
	{#if liste}
		<button class="fermer-liste" onclick={() => (liste = false)} aria-label={tr('Fermer la liste', 'Close the list')}>✕</button>
	{/if}

	<Legende />
	<Menu bind:menu />
</div>

<style>
	.cerveau {
		position: relative;
		width: 100%;
		height: 100%;
		min-height: 18rem;
		overflow: hidden;
		background: var(--fond);
		font-family: var(--police-texte);
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
	}
	.calque {
		position: absolute;
		inset: 0;
		pointer-events: none;
		visibility: hidden;
	}
	.pret .calque,
	.liste .calque {
		visibility: visible;
	}
	.noeud.eteint {
		opacity: 0.25;
	}
	.relier .noeud {
		cursor: crosshair;
	}

	/* A transparent hit target over each neuron; the shader draws the neuron itself. */
	.noeud {
		position: absolute;
		left: 0;
		top: 0;
		width: 1.75rem;
		height: 1.75rem;
		translate: -50% -50%;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--encre);
		cursor: pointer;
		pointer-events: auto;
	}
	.noeud:focus-visible,
	.premier {
		outline: 2px solid var(--encre);
		outline-offset: 2px;
	}
	.premier {
		outline-style: dashed;
	}
	.etiquette {
		position: absolute;
		left: calc(100% + 0.4rem);
		top: 50%;
		translate: 0 -50%;
		display: block;
		width: max-content;
		max-width: min(21rem, 40vw);
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--surface-2);
		background: color-mix(in srgb, var(--fond) 88%, transparent);
		font: 400 0.78rem/1.25 var(--police-texte);
		text-align: left;
		opacity: 0;
		transition: opacity 0.15s ease-out;
		pointer-events: none;
	}
	.gauche .etiquette {
		left: auto;
		right: calc(100% + 0.4rem);
	}
	.etiquette :global(.forme) {
		margin-right: 0.4rem;
	}
	.etiquette em {
		font-style: normal;
		color: color-mix(in srgb, var(--encre) 70%, var(--fond));
	}
	.noeud:hover .etiquette,
	.noeud:focus-visible .etiquette,
	.choisi .etiquette,
	.premier .etiquette {
		opacity: 1;
	}

	/* List view: the same buttons, stacked and readable, for keyboards and machines without WebGL. */
	.liste .calque {
		inset: 0 auto 0 0;
		width: min(24rem, 100%);
		overflow-y: auto;
		padding: 3.4rem 0.6rem 4rem;
		background: color-mix(in srgb, var(--fond) 94%, transparent);
		pointer-events: auto;
	}
	/* The list takes the left; the 3D view keeps the rest instead of hiding behind it. */
	.liste canvas {
		left: min(24rem, 100%);
		width: calc(100% - min(24rem, 100%));
	}
	/* Clear of the tools above and the legend below. */
	.plat {
		position: absolute;
		inset: 3rem 0.5rem 2.6rem;
	}
	.liste .plat {
		left: min(24rem, 100%);
	}
	.liste.relier .calque {
		padding-top: 6.2rem;
	}
	.liste .noeud {
		position: static;
		display: block;
		width: 100%;
		height: auto;
		translate: none;
		transform: none !important;
		visibility: visible !important;
		border-radius: 0;
	}
	.liste .etiquette {
		position: static;
		translate: none;
		width: auto;
		max-width: none;
		margin: 0.15rem 0;
		border-color: transparent;
		opacity: 1;
	}
	.liste .fait .etiquette {
		font-weight: 600;
	}
	.liste .noeud:hover .etiquette,
	.liste .choisi .etiquette {
		border-color: var(--surface-2);
		background: var(--surface);
	}

	.outils {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		display: flex;
		gap: 0.3rem;
	}
	.outils button {
		min-height: 2rem;
		padding: 0.3rem 0.65rem;
		border: 1px solid var(--surface-2);
		background: var(--surface);
		color: var(--encre);
		font: 600 0.72rem var(--police-texte);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.outils button:hover:not(:disabled) {
		border-color: color-mix(in srgb, var(--accord) 50%, var(--surface-2));
	}
	.outils button[aria-pressed='true'] {
		border-color: var(--accord);
		color: var(--accord);
	}
	.outils button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.outils .affichage {
		display: grid;
		place-items: center;
		padding: 0 0.5rem;
		anchor-name: --affichage;
	}
	.affichage svg {
		width: 1rem;
		height: 1rem;
		fill: currentColor;
	}
	/* Small and out of the way: the halo and the outline are optional looks, not part of the reading. */
	.options {
		position-anchor: --affichage;
		inset: anchor(bottom) anchor(right) auto auto;
		margin: 0.3rem 0 0;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--surface-2);
		background: var(--surface);
		color: var(--encre);
		font: 400 0.75rem var(--police-texte);
	}
	.options label {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.25rem 0;
		cursor: pointer;
	}
	.fermer-liste {
		position: absolute;
		top: 0.4rem;
		left: calc(min(24rem, 100%) - 2.85rem);
		z-index: 2;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid var(--surface-2);
		background: var(--surface);
		color: var(--encre);
		font-size: 1rem;
		cursor: pointer;
	}
	.fermer-liste:hover {
		border-color: var(--accord);
	}

	.fil {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.fil line {
		stroke: var(--encre);
		stroke-width: 1.5;
		stroke-dasharray: 5 5;
	}
	.erreur {
		margin: 0 0 0.6rem;
		font-size: 0.8rem;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--conflit);
		background: var(--surface);
	}

	@media (max-width: 760px) {
		/* The tools keep the first line; the list's header and its close button come under them. */
		.fermer-liste {
			top: 3.3rem;
		}
		.liste .calque {
			padding-top: 6.2rem;
		}
		.liste.relier .calque {
			padding-top: 9rem;
		}
	}
</style>
