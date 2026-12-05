<script lang="ts">
	import type { Analyse } from './affichage.ts';

	let { analyses }: { analyses: Analyse[] } = $props();
	let index = $state(0);
	const courante = $derived(analyses[Math.min(index, analyses.length - 1)]);
	const max = $derived(Math.max(1, ...(courante?.lignes.map((l) => l.total) ?? [])));
	const VISIBLES = 12;
	const nom = (titre: string) => titre.replace(/^Par (.)/, (_, c: string) => c.toUpperCase());
</script>

<div class="analyses">
	<div class="onglets" role="group" aria-label="Analyser par">
		{#each analyses as a, i (a.par)}
			<button class="discret" aria-pressed={i === index} onclick={() => (index = i)}>{nom(a.titre)}</button>
		{/each}
	</div>
	{#if courante}
		{#if courante.lignes.length === 0}
			<p class="vide">Rien à analyser ici pour l’instant.</p>
		{:else}
			<table>
				<caption class="sr">{courante.titre}</caption>
				<thead><tr><th scope="col">{nom(courante.titre)}</th><th scope="col"><span class="sr">Proportion</span></th><th scope="col">{courante.par === 'statut' ? 'Corrections' : 'Reçus'}</th>{#if courante.par !== 'statut'}<th scope="col">Personnes</th>{/if}</tr></thead>
				<tbody>
					{#each courante.lignes.slice(0, VISIBLES) as l (l.cle)}
						<tr>
							<td>{l.libelle}</td>
							<td class="jauge"><span class="barre"><span style:--teinte="var(--encre)" style:width="{(100 * l.total) / max}%"></span></span></td>
							<td class="mono">{l.total.toLocaleString('fr-FR')}</td>
							{#if l.destinataires !== null}<td class="mono">{l.destinataires.toLocaleString('fr-FR')}</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
			{#if courante.lignes.length > VISIBLES}<p class="trace">{VISIBLES} premiers sur {courante.lignes.length}.</p>{/if}
		{/if}
	{/if}
</div>

<style>
	.analyses { display: grid; gap: 0.7rem; }
	table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
	th { text-align: left; font-size: 0.75rem; color: var(--discret); font-weight: 600; padding: 0.3rem 0.4rem; }
	td { padding: 0.45rem 0.4rem; border-top: 1px solid var(--surface-2); }
	td:first-child { max-width: 16rem; overflow-wrap: anywhere; }
	.jauge { width: 40%; }
	@media (max-width: 640px) { .jauge { width: 25%; } }
</style>
