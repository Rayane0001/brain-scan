<script lang="ts">
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { evaluerQualite, synthese, type LigneQualite } from './qualite.ts';

	let { donnees, live = [] }: {
		donnees: Pick<DonneesCerveau, 'faits' | 'sections'> & Partial<Pick<DonneesCerveau, 'liens' | 'noeuds'>>;
		/** Verdicts on real model outputs seen in this session; shown apart from the injected cases. */
		live?: LigneQualite[];
	} = $props();
	const evaluation = $derived.by(() => {
		try {
			return { lignes: evaluerQualite(donnees, { live }) };
		} catch (e) {
			return { erreur: (e as Error).message };
		}
	});
	const BUTS = { rapport: 'Rapport', patch: 'Correctif', correction: 'Message' };
</script>

<section class="qualite" aria-label="Centre qualité de l’IA">
	<h3>Centre qualité de l’IA</h3>
	{#if 'erreur' in evaluation}
		<p role="status">{evaluation.erreur}</p>
	{:else}
		{@const s = synthese(evaluation.lignes)}
		<p class="bilan" data-testid="qualite-bilan">
			<strong>{s.conformes} / {s.total}</strong> verdicts conformes · {s.rejetsAttendus} sorties piégées
			· {s.parOrigine.injecte} injectées, {s.parOrigine.live} réelles
		</p>
		<p class="note">Chaque ligne passe par les vrais validateurs. « Injecté » : sortie fabriquée pour piéger le validateur, aucun appel au modèle. « Réel » : sortie d’un modèle observée dans cette session.</p>
		<ul class="usages">
			{#each Object.entries(BUTS) as [but, nom] (but)}
				{@const ls = evaluation.lignes.filter((l) => l.but === but)}
				<li class:ecart={ls.some((l) => !l.conforme)}><strong>{nom}</strong> {ls.filter((l) => l.conforme).length} / {ls.length}</li>
			{/each}
		</ul>
		<!-- Open by default only when something is wrong: the exception is what a reader must see. -->
		<details open={s.conformes < s.total}>
		<summary>Voir les {s.total} cas</summary>
		<div class="tableau">
			<table>
				<thead><tr><th>Usage</th><th>Fait</th><th>Cas</th><th>Origine</th><th>Attendu</th><th>Obtenu</th><th>Raison</th></tr></thead>
				<tbody>
					{#each evaluation.lignes as l, i (i)}
						<tr class:ecart={!l.conforme}>
							<td>{BUTS[l.but]}</td><td><code>{l.fait}</code></td><td>{l.cas}</td>
							<td><span class="origine {l.origine}">{l.origine === 'live' ? 'Réel' : 'Injecté'}</span></td>
							<td>{l.attendu === 'accepte' ? 'Accepté' : 'Refusé'}</td>
							<td class="verdict">{l.obtenu === 'accepte' ? 'Accepté' : 'Refusé'}{l.conforme ? '' : ' ⚠'}</td>
							<td class="raisons">{l.raisons.join(' ')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		</details>
	{/if}
</section>

<style>
	.qualite { display: grid; gap: 0.6rem; padding: 1.25rem; border-radius: var(--rayon); background: var(--surface); color: var(--encre); }
	h3 { margin: 0; font: 600 1.05rem var(--police-titre); }
	p { margin: 0; }
	.bilan strong { color: var(--accord); font: 600 1.2rem var(--police-titre); }
	.note { color: var(--neutre); font-size: 0.8rem; }
	.tableau { overflow-x: auto; margin-top: 0.5rem; }
	.usages { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
	.usages li { padding: 0.35rem 0.75rem; border: 1px solid var(--surface-2); border-radius: 999px; font-size: 0.85rem; }
	.usages li.ecart { border-color: var(--conflit); color: var(--conflit); }
	summary { color: var(--neutre); cursor: pointer; font-size: 0.85rem; }
	table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
	th, td { padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--surface-2); text-align: left; vertical-align: top; }
	th { color: var(--neutre); font-weight: 600; }
	.ecart { background: color-mix(in oklch, var(--conflit) 14%, transparent); }
	.ecart .verdict { color: var(--conflit); font-weight: 600; }
	.raisons { color: var(--neutre); max-width: 28rem; }
	.origine { padding: 0.1em 0.5em; border: 1px solid currentColor; border-radius: 999px; font: 0.7rem var(--police-code); }
	.injecte { color: var(--reparer); border-style: dashed; }
	.live { color: var(--machine); }
</style>
