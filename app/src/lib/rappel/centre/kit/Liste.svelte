<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { paginer } from '../liste.ts';

	type Filtre = { id: string; libelle: string; test: (x: T) => boolean };
	type Tri = { id: string; libelle: string; cmp: (a: T, b: T) => number };
	let {
		items, texte, cle, nom, ligne, filtres = [], tris = [], parPage = 20, filtre = $bindable(''), recherche = $bindable(''),
		vide = 'Aucun résultat.'
	}: {
		items: readonly T[]; texte: (x: T) => string; cle: (x: T) => string; nom: string; ligne: Snippet<[T]>;
		filtres?: Filtre[]; tris?: Tri[]; parPage?: number; filtre?: string; recherche?: string; vide?: string;
	} = $props();
	const id = $props.id();
	let tri = $state('');
	let page = $state(0);

	const resultat = $derived(paginer(items, {
		texte, recherche, parPage, page,
		filtre: filtres.find((f) => f.id === filtre)?.test,
		tri: (tris.find((t) => t.id === tri) ?? tris[0])?.cmp
	}));
	// A new search or filter starts back at the first page.
	$effect(() => { void recherche; void filtre; void tri; page = 0; });
</script>

<div class="liste">
	<div class="outils">
		<label class="recherche"><span class="sr">Rechercher dans les {nom}</span>
			<input id="{id}-q" type="search" placeholder="Rechercher…" bind:value={recherche} />
		</label>
		{#if filtres.length}
			<label><span class="sr">Filtrer les {nom}</span>
				<select bind:value={filtre}>
					<option value="">Tous les états</option>
					{#each filtres as f (f.id)}<option value={f.id}>{f.libelle}</option>{/each}
				</select>
			</label>
		{/if}
		{#if tris.length > 1}
			<label><span class="sr">Trier les {nom}</span>
				<select bind:value={tri}>{#each tris as t (t.id)}<option value={t.id}>{t.libelle}</option>{/each}</select>
			</label>
		{/if}
		<p class="compte" aria-live="polite" data-testid="compte-{nom}">{resultat.total.toLocaleString('fr-FR')} {nom}</p>
	</div>
	{#if resultat.total === 0}
		<p class="vide">{vide}</p>
	{:else}
		<ul aria-label={nom}>
			{#each resultat.lignes as x (cle(x))}<li>{@render ligne(x)}</li>{/each}
		</ul>
	{/if}
	{#if resultat.pages > 1}
		<nav class="pages" aria-label="Pages des {nom}">
			<button class="discret" disabled={resultat.page === 0} onclick={() => (page = resultat.page - 1)}>Précédente</button>
			<span>Page {resultat.page + 1} sur {resultat.pages}</span>
			<button class="discret" disabled={resultat.page >= resultat.pages - 1} onclick={() => (page = resultat.page + 1)}>Suivante</button>
		</nav>
	{/if}
</div>

<style>
	.outils { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.6rem; }
	.outils label { margin: 0; }
	.recherche { flex: 1 1 12rem; }
	.recherche input { width: 100%; box-sizing: border-box; }
	.compte { margin: 0 0 0 auto; font: 600 0.78rem var(--police-code); color: var(--discret); }
	ul { display: grid; gap: 1px; background: var(--surface-2); border: 1px solid var(--surface-2); }
	li { background: var(--surface); }
	.vide { margin: 0; padding: 1rem; color: var(--discret); border: 1px dashed var(--surface-2); }
	.pages { display: flex; align-items: center; justify-content: center; gap: 0.8rem; margin-top: 0.6rem; font-size: 0.85rem; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
