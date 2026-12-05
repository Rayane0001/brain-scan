<script lang="ts">
	import type { Classement, RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import type { Lab } from './lab.svelte.ts';

	let { lab }: { lab: Lab } = $props();
	const PAR_PAGE = 50;
	const classements: Classement[] = ['errone', 'perime', 'exception', 'incertain', 'juste', 'deja_corrige', 'invalide'];
	let filtre = $state<Classement | ''>('');
	let recherche = $state('');
	let page = $state(0);
	let choisi = $state.raw<RecuClasse | null>(null);

	const impact = $derived(lab.impact?.resultat);
	const filtres = $derived.by(() => {
		const q = recherche.trim().toLowerCase();
		return (impact?.recus ?? []).filter((r) => (!filtre || r.classement === filtre) &&
			(!q || String(r.recu.id).toLowerCase().includes(q) || String(r.recu.destinataire).toLowerCase().includes(q)));
	});
	const pages = $derived(Math.max(1, Math.ceil(filtres.length / PAR_PAGE)));
	const courante = $derived(Math.min(page, pages - 1));
	const visibles = $derived(filtres.slice(courante * PAR_PAGE, (courante + 1) * PAR_PAGE));
</script>

<section aria-labelledby="t-impact">
	<h2 id="t-impact">3 · Impact</h2>
	<p class="note">Exécute <code>indexerRecus</code> puis <code>analyserImpact</code> sur le scénario et les reçus synthétiques générés.</p>
	<div class="actions"><button class="primaire" onclick={() => lab.analyser()}>Analyser l’impact</button></div>
	{#if lab.erreurImpact}<p class="erreur" role="alert">{lab.erreurImpact}</p>{/if}
	{#if impact}
		<p class="chiffres" data-testid="impact-chiffres">
			<span>version <b>{impact.version}</b></span>
			<span>pages <b data-testid="pages-affectees">{impact.pages.length}</b></span>
			<span>reçus à corriger <b data-testid="recus-affectes">{impact.compteurs.errone}</b></span>
			<span>destinataires uniques <b data-testid="destinataires-uniques">{impact.destinataires.length}</b></span>
			<span>reçus analysés <b>{impact.recus.length}</b></span>
		</p>
		<p class="chiffres">
			{#each classements as c (c)}<span>{c} <b data-testid="compte-{c}">{impact.compteurs[c]}</b></span>{/each}
			<span>doublons <b data-testid="compte-doublons">{impact.compteurs.doublons}</b></span>
		</p>
		{#if impact.pages.length}
			<h3>Pages qui portent une autre valeur</h3>
			<ul>
				{#each impact.pages as p (p.section)}
					<li class:erreur={p.sectionInconnue}>{p.page} : « {p.citation} » ({p.valeur})</li>
				{/each}
			</ul>
		{/if}

		<h3>Reçus</h3>
		<div class="actions">
			<label>Classement
				<select bind:value={filtre}>
					<option value="">tous</option>
					{#each classements as c (c)}<option value={c}>{c}</option>{/each}
				</select>
			</label>
			<label>Identifiant ou destinataire <input type="search" bind:value={recherche} /></label>
			<span>{filtres.length} reçus · page {courante + 1}/{pages}</span>
			<button onclick={() => (page = Math.max(0, courante - 1))} disabled={courante === 0}>Précédente</button>
			<button onclick={() => (page = Math.min(pages - 1, courante + 1))} disabled={courante >= pages - 1}>Suivante</button>
		</div>
		<table>
			<thead><tr><th>Reçu</th><th>Destinataire</th><th>Valeur</th><th>Date</th><th>Classement</th></tr></thead>
			<tbody>
				{#each visibles as r, i (i)}
					<tr>
						<td><button onclick={() => (choisi = r)} aria-label="Voir la preuve du reçu {r.recu.id}">{r.recu.id}</button></td>
						<td>{r.recu.destinataire}</td>
						<td>{r.recu.valeur_donnee}</td>
						<td>{r.recu.date ?? '—'}</td>
						<td class:ko={r.classement === 'errone'}>{r.classement}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		{#if choisi}
			<div data-testid="preuve" aria-live="polite">
				<h3>Reçu {choisi.recu.id} · {choisi.classement}</h3>
				<p>Preuve : {choisi.preuve}</p>
				<pre>{JSON.stringify(choisi.recu, null, 1)}</pre>
			</div>
		{/if}
	{/if}
</section>
