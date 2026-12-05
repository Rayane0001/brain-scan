<script lang="ts">
	import type { Lab } from './lab.svelte.ts';

	// Which value applies when, against the decision and the dates of the generated answers. Dates only, no invented data.
	let { lab }: { lab: Lab } = $props();
	const f = $derived(lab.form);
	const jours = $derived.by(() => {
		const recus = lab.synthese?.pour === lab.scenario ? lab.synthese?.resultat.recus ?? [] : [];
		const dates = recus.map((r) => r.date).filter((d): d is string => typeof d === 'string').sort();
		return { premier: dates[0] ?? null, dernier: dates.at(-1) ?? null };
	});
	const effet = $derived(f.nature === 'changement' && !f.effetManquant ? f.effetLe : null);
	const bornes = $derived([effet, f.decideLe, jours.premier, jours.dernier].filter((d): d is string => !!d).map((d) => Date.parse(d)).filter(Number.isFinite));
	const min = $derived(Math.min(...bornes) - 864e5 * 10);
	const max = $derived(Math.max(...bornes) + 864e5 * 10);
	const part = (d: string) => (Date.parse(d) - min) / (max - min);
	const pos = (d: string) => `${part(d) * 100}%`;
	const date = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<figure class="chrono">
	<figcaption class="sr">Chronologie d’applicabilité</figcaption>
	{#if bornes.length}
		<div class="piste">
			{#if effet}
				<div class="periode ancienne" style:width={pos(effet)} title="{f.originale} {f.unite} applicable"><span>{f.originale} {f.unite} applicable</span></div>
				<div class="periode nouvelle" style:left={pos(effet)}><span>{f.corrigee} {f.unite} applicable</span></div>
			{:else}
				<div class="periode nouvelle" style:left="0"><span>{f.corrigee} {f.unite}, toujours vrai (correction)</span></div>
			{/if}
			{#if jours.premier && jours.dernier}
				<div class="recus" style:left={pos(jours.premier)} style:width="calc({pos(jours.dernier)} - {pos(jours.premier)})" title="Réponses générées"></div>
			{/if}
		</div>
		<ul class="reperes">
			{#if effet}<li class:fin={part(effet) > 0.7} style:left={pos(effet)}><b>Effet</b> {date(effet)}</li>{/if}
			<li class:fin={part(f.decideLe) > 0.7} style:left={pos(f.decideLe)}><b>Décision</b> {date(f.decideLe)}</li>
		</ul>
		{#if jours.premier && jours.dernier}<p class="discret-texte">Réponses générées du {date(jours.premier)} au {date(jours.dernier)}.</p>{/if}
	{/if}
</figure>

<style>
	.chrono { margin: 0.4rem 0 0; }
	.piste { position: relative; height: 2.4rem; background: var(--fond); overflow: hidden; }
	.periode { position: absolute; top: 0; bottom: 0.5rem; display: flex; align-items: center; padding: 0 0.6rem; font-size: 0.78rem; white-space: nowrap; overflow: hidden; }
	.ancienne { left: 0; color: var(--neutre); border-bottom: 2px dashed var(--neutre); }
	.nouvelle { right: 0; color: var(--encre); border-bottom: 2px solid var(--encre); }
	.recus { position: absolute; bottom: 0; height: 0.35rem; min-width: 2px; background: var(--machine); }
	.reperes { position: relative; height: 2.6rem; }
	.reperes li { position: absolute; top: 0; padding-top: 0.35rem; font-size: 0.75rem; white-space: nowrap; border-left: 1px solid var(--encre); padding-left: 0.3rem; }
	.reperes li.fin { translate: -100% 0; padding: 0.35rem 0.3rem 0 0; text-align: right; border-left: 0; border-right: 1px solid var(--encre); }
	.reperes b { display: block; font: 600 0.65rem var(--police-code); text-transform: uppercase; letter-spacing: 0.08em; color: var(--neutre); }
</style>
