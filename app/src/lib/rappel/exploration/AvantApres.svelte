<script lang="ts">
	import type { AvantApres } from './affichage.ts';
	import { LIBELLES } from './source.ts';

	let { donnees: a }: { donnees: AvantApres } = $props();
	const total = $derived(a.valeurs.reduce((s, v) => s + v.recus, 0));
	const nombre = (n: number) => n.toLocaleString('fr-FR');
	const part = (n: number, sur: number) => (sur ? `${Math.round((100 * n) / sur)}%` : '0%');
	const avecUnite = (v: string) => `${v} ${a.unite}`.trim();
</script>

<div class="avant-apres">
	<section aria-labelledby="avant-titre">
		<h3 id="avant-titre">Avant : ce qui a été dit</h3>
		<ul class="valeurs">
			{#each a.valeurs as v (v.valeur)}
				<li>
					<span class="valeur" class:decidee={v.decidee}>{avecUnite(v.valeur)}</span>
					<span class="barre" style:--teinte={v.decidee ? 'var(--accord)' : 'var(--conflit)'}><span style:width={part(v.recus, total)}></span></span>
					<span class="trace">{nombre(v.recus)} {v.recus > 1 ? 'reçus' : 'reçu'} · {nombre(v.destinataires)} pers.</span>
				</li>
			{/each}
		</ul>
	</section>
	<div class="fleche" aria-hidden="true">→</div>
	<section aria-labelledby="apres-titre">
		<h3 id="apres-titre">Après : la valeur décidée <mark>{avecUnite(a.decidee)}</mark></h3>
		<dl class="bilan">
			<div style:--teinte={LIBELLES.errone.couleur}><dt>À corriger</dt><dd><b>{nombre(a.aCorriger.destinataires)}</b> personnes ({nombre(a.aCorriger.recus)} reçus)</dd></div>
			<div style:--teinte={LIBELLES.perime.couleur}><dt>Préservés</dt><dd><b>{nombre(a.preserves.perime + a.preserves.exception)}</b> justes à l’époque ou en exception</dd></div>
			<div style:--teinte={LIBELLES.incertain.couleur}><dt>Incertitude restante</dt><dd><b>{nombre(a.incertains)}</b> reçus en revue humaine</dd></div>
			<div style:--teinte={LIBELLES.deja_corrige.couleur}><dt>Déjà corrigés</dt><dd><b>{nombre(a.dejaCorriges)}</b> reçus</dd></div>
		</dl>
		<div class="progres">
			<p>Pages approuvées <span class="mono">{a.pages.faites}/{a.pages.total}</span></p>
			<span class="barre"><span style:width={part(a.pages.faites, a.pages.total)}></span></span>
			<p>Personnes prévenues (simulation, sur les personnes à corriger) <span class="mono">{nombre(a.personnes.faites)}/{nombre(a.personnes.total)}</span></p>
			<span class="barre"><span style:width={part(a.personnes.faites, a.personnes.total)}></span></span>
		</div>
	</section>
</div>

<style>
	.avant-apres { display: grid; grid-template-columns: 1fr auto 1fr; gap: 1rem; align-items: start; }
	section { display: grid; gap: 0.7rem; padding: 0.9rem 1rem; border-radius: 0.75rem; background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); }
	.fleche { align-self: center; font-size: 1.6rem; color: var(--discret); }
	.valeurs { display: grid; gap: 0.55rem; }
	.valeurs li { display: grid; grid-template-columns: 5.5rem 1fr; gap: 0.2rem 0.7rem; align-items: center; }
	.valeurs .trace { grid-column: 2; }
	.valeur { font: 700 1rem var(--police-code); color: var(--conflit); }
	.valeur.decidee { color: var(--accord); }
	.bilan { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin: 0; }
	.bilan div { padding: 0.55rem 0.7rem; border-radius: 0.6rem; border-inline-start: 3px solid var(--teinte); background: var(--surface); }
	.bilan dt { font-size: 0.75rem; color: var(--discret); }
	.bilan dd { margin: 0; font-size: 0.85rem; }
	.bilan b { font: 700 1.2rem var(--police-code); }
	.progres { display: grid; gap: 0.3rem; font-size: 0.82rem; }
	.progres p { display: flex; justify-content: space-between; }
	@media (max-width: 900px) {
		.avant-apres { grid-template-columns: 1fr; }
		.fleche { justify-self: center; rotate: 90deg; }
	}
	@media (max-width: 420px) { .bilan { grid-template-columns: 1fr; } }
</style>
