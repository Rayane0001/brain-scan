<script lang="ts">
	import { onMount } from 'svelte';
	import { grapheImpact, type Incident, type NatureLien, type NoeudImpact } from '@brainscan/moteur/rappel/index.ts';
	import { disposer, LARGEUR_MOBILE, modePourLargeur, NATURES, preuveNoeud } from './graphe-vue.ts';
	import { LIBELLES, type SourceRappel } from './source.ts';

	let { incident, source, maxGroupes = 8 }: { incident: Incident; source: SourceRappel; maxGroupes?: number } = $props();

	const graphe = $derived(grapheImpact(incident.impact, source.donnees, { maxGroupes }));
	const vue = $derived(disposer(graphe));
	let mode = $state<'graphe' | 'liste'>('graphe');
	let choisiManuellement = false;
	let choisi = $state<string | null>(null);
	let survole = $state<string | null>(null);

	const actif = $derived(survole ?? choisi);
	const voisins = $derived.by(() => {
		if (!actif) return null;
		const v = new Set([actif]);
		for (const l of graphe.liens) if (l.source === actif || l.cible === actif) { v.add(l.source); v.add(l.cible); }
		return v;
	});
	const noeudChoisi = $derived(graphe.noeuds.find((n) => n.id === choisi) ?? null);
	const preuve = $derived(noeudChoisi ? preuveNoeud(noeudChoisi, incident, source.donnees) : null);
	const parId = $derived(new Map(graphe.noeuds.map((n) => [n.id, n])));
	const natures = $derived(new Set(graphe.liens.map((l) => l.nature)));
	const GENRES: Record<NoeudImpact['genre'], string> = {
		fait: 'Fait', section: 'Source', assistant: 'Assistant', groupe_recus: 'Reçus', destinataire: 'Destinataire',
		groupe_destinataires: 'Regroupés', noeud_cerveau: 'Cerveau'
	};
	const COULEURS: Record<NatureLien, string> = {
		provenance_verifiee: 'var(--neutre)', dependance_confirmee: 'var(--accord)', dependance_potentielle: 'var(--reparer)', hypothese_ia: 'var(--machine)'
	};
	const teinte = (n: NoeudImpact) =>
		n.classement ? LIBELLES[n.classement].couleur : n.genre === 'fait' ? 'var(--encre)' : n.genre === 'section'
			? (incident.impact.pages.some((p) => `section:${p.section}` === n.id) ? 'var(--conflit)' : 'var(--accord)') : 'var(--neutre)';
	// Groups read as the verdict's plain words; the engine code stays in the evidence panel.
	const nomDe = (n: NoeudImpact) => (n.genre === 'groupe_recus' && n.classement ? `${LIBELLES[n.classement].court} · ${n.via}` : n.libelle);
	const court = (t: string, n = 26) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
	const choisir = (id: string) => (choisi = choisi === id ? null : id);
	const choisirMode = (valeur: 'graphe' | 'liste') => {
		choisiManuellement = true;
		mode = valeur;
	};
	const clavier = (e: KeyboardEvent, id: string) => {
		if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(id); }
	};

	onMount(() => {
		const media = window.matchMedia(`(max-width: ${LARGEUR_MOBILE}px)`);
		const adapter = () => { mode = modePourLargeur(window.innerWidth, mode, choisiManuellement); };
		adapter();
		media.addEventListener('change', adapter);
		return () => media.removeEventListener('change', adapter);
	});
</script>

<div class="graphe">
	<div class="barre-outils">
		<div class="onglets" role="group" aria-label="Présentation">
			<button class="discret" aria-pressed={mode === 'graphe'} onclick={() => choisirMode('graphe')}>Graphe</button>
			<button class="discret" aria-pressed={mode === 'liste'} onclick={() => choisirMode('liste')}>Liste accessible</button>
		</div>
		<ul class="legende" aria-label="Légende des liens">
			{#each Object.entries(NATURES) as [nature, { libelle, trait }] (nature)}
				<li class:absent={!natures.has(nature as NatureLien)}>
					<svg width="28" height="8" aria-hidden="true"><line x1="1" y1="4" x2="27" y2="4" stroke={COULEURS[nature as NatureLien]} stroke-width="2" stroke-dasharray={trait} /></svg>
					{libelle}{#if !natures.has(nature as NatureLien)}<span class="sr"> (aucun ici)</span>{/if}
				</li>
			{/each}
		</ul>
	</div>

	{#if mode === 'graphe'}
		<p class="trace defiler">Faites défiler le graphe horizontalement, ou passez à la liste.</p>
		<div class="cadre">
			<svg viewBox="0 0 {vue.largeur} {vue.hauteur}" style:min-width="{vue.largeur}px" role="group" aria-label="Graphe d’impact : fait, sources, assistants, reçus, destinataires">
				<g class="liens" aria-hidden="true">
					{#each vue.liens as l (l.source + l.cible + l.nature)}
						<path d={l.d} stroke={COULEURS[l.nature]} stroke-dasharray={NATURES[l.nature].trait}
							class:eteint={voisins && !(voisins.has(l.source) && voisins.has(l.cible))} />
					{/each}
				</g>
				{#each vue.noeuds as n (n.id)}
					<g class="noeud" class:eteint={voisins && !voisins.has(n.id)} class:choisi={choisi === n.id}
						transform="translate({n.x} {n.y})" role="button" tabindex="0" aria-pressed={choisi === n.id}
						aria-label="{GENRES[n.genre]} : {nomDe(n)}{n.compte !== undefined ? `, ${n.compte}` : ''}"
						onclick={() => choisir(n.id)} onkeydown={(e) => clavier(e, n.id)}
						onpointerenter={() => (survole = n.id)} onpointerleave={() => (survole = null)}
						onfocus={() => (survole = n.id)} onblur={() => (survole = null)}>
						<title>{nomDe(n)}</title>
						<circle r={n.genre === 'fait' ? 11 : 8} fill={teinte(n)} />
						<text x="14" y="-2">{court(nomDe(n))}</text>
						<text x="14" y="12" class="sous">{GENRES[n.genre]}{n.compte !== undefined ? ` · ${n.compte.toLocaleString('fr-FR')}` : ''}</text>
					</g>
				{/each}
			</svg>
		</div>
	{:else}
		<table class="liste">
			<caption class="sr">Liens du graphe d’impact</caption>
			<thead><tr><th scope="col">De</th><th scope="col">Vers</th><th scope="col">Nature</th></tr></thead>
			<tbody>
				{#each graphe.liens as l (l.source + l.cible + l.nature)}
					{@const a = parId.get(l.source)}
					{@const b = parId.get(l.cible)}
					<tr>
						<td><button class="lien" aria-pressed={choisi === l.source} onclick={() => (choisi = l.source)}>{a && nomDe(a)}</button> <span class="trace">{a && GENRES[a.genre]}</span></td>
						<td><button class="lien" aria-pressed={choisi === l.cible} onclick={() => (choisi = l.cible)}>{b && nomDe(b)}{b?.compte !== undefined ? ` (${b.compte})` : ''}</button> <span class="trace">{b && GENRES[b.genre]}</span></td>
						<td>{NATURES[l.nature].libelle}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	<aside class="preuve" aria-live="polite" aria-label="Preuve de l’élément choisi">
		{#if preuve}
			<p class="etiquette">{preuve.genre}</p>
			<h3>{preuve.titre}</h3>
			<dl>{#each preuve.lignes as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}</dl>
			{#each preuve.citations as c, i (i)}<blockquote>« {c.texte} » <cite>{c.source}</cite></blockquote>{/each}
		{:else}
			<p class="trace">Choisissez un élément pour voir sur quoi il repose. Seuls les liens présents dans les données sont dessinés.</p>
		{/if}
	</aside>
</div>

<style>
	.graphe { display: grid; gap: 0.8rem; }
	.defiler { display: none; }
	@media (max-width: 760px) { .defiler { display: block; } }
	.barre-outils { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: center; justify-content: space-between; }
	.legende { display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; font-size: 0.78rem; color: var(--discret); }
	.legende li { display: inline-flex; align-items: center; gap: 0.4rem; }
	.legende li.absent { opacity: 0.45; }
	.cadre { overflow-x: auto; border-radius: 0.75rem; background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); }
	svg[role='group'] { display: block; width: 100%; min-width: 720px; height: auto; }
	path { fill: none; stroke-width: 1.6; opacity: 0.75; }
	.noeud { cursor: pointer; outline: none; }
	.noeud text { fill: var(--encre); font: 500 13px var(--police-texte); }
	.noeud text.sous { fill: var(--discret); font: 400 10.5px var(--police-code); }
	.noeud circle { stroke: var(--fond); stroke-width: 2; }
	.noeud:focus-visible circle, .noeud.choisi circle { stroke: var(--encre); stroke-width: 3; }
	.eteint { opacity: 0.25; }
	@media (prefers-reduced-motion: no-preference) {
		path, .noeud { transition: opacity 0.15s; }
	}
	.liste { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
	.liste th { text-align: left; font-size: 0.78rem; color: var(--discret); padding: 0.4rem; }
	.liste td { padding: 0.45rem 0.4rem; border-top: 1px solid var(--surface-2); vertical-align: top; }
	.preuve { padding: 0.9rem 1rem; border-radius: 0.75rem; background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); display: grid; gap: 0.5rem; }
	.preuve h3 { margin: 0; }
	blockquote { margin: 0; }
	cite { display: block; font-size: 0.78rem; color: var(--discret); font-style: normal; }
</style>
