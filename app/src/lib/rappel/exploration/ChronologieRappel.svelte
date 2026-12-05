<script lang="ts">
	import './exploration.css';
	import { chronologie, type Classement } from '@brainscan/moteur/rappel/index.ts';
	import { bandesChronologie, type Bande } from './affichage.ts';
	import Provenance from './Provenance.svelte';
	import { CLASSEMENTS, incidentActif, LIBELLES, type SourceRappel } from './source.ts';

	let { source, incident: idIncident = null, bandes: n = 36 }: { source: SourceRappel; incident?: string | null; bandes?: number } = $props();
	const incident = $derived(incidentActif(source, idIncident));
	const vue = $derived(incident
		? bandesChronologie(chronologie(incident.impact, incident.resolution, source.donnees.sections, incident), n) : null);
	let choisie = $state<number | null>(null);
	const bande = $derived<Bande | null>(vue && choisie !== null ? vue.bandes[choisie] ?? null : null);

	const L = 1000;
	const H = 180;
	const CAS: { classement: Classement; titre: string; texte: string }[] = [
		{ classement: 'errone', titre: 'Erreur historique', texte: 'La réponse était déjà fausse le jour où elle a été donnée.' },
		{ classement: 'perime', titre: 'Changement de règle', texte: 'La réponse était juste à l’époque ; la règle a changé depuis.' },
		{ classement: 'exception', titre: 'Exception', texte: 'Une autre valeur s’appliquait légitimement à cette personne.' },
		{ classement: 'incertain', titre: 'Applicabilité inconnue', texte: 'Rien ne dit quelle règle s’appliquait : une personne tranche.' }
	];
	const REPERES = { effet: 'var(--machine)', decision: 'var(--accord)', remediation: 'var(--reparer)' } as const;
	const NOMS = { effet: 'Prise d’effet', decision: 'Décision', remediation: 'Correction' } as const;
	const nombre = (x: number) => x.toLocaleString('fr-FR');
	const clavier = (e: KeyboardEvent, i: number) => {
		if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisie = choisie === i ? null : i; }
	};
	// Remediation events can be many: one marker per day is enough to read the timeline.
	const reperes = $derived(vue ? [...new Map(vue.reperes.map((r) => [`${r.genre}:${r.date}`, r])).values()] : []);
</script>

<section class="ui exploration" aria-labelledby="chrono-titre">
	<div class="entete">
		<h2 id="chrono-titre">Chronologie</h2>
		<Provenance {source} />
	</div>
	{#if !incident || !vue}
		<p class="vide">Aucun incident : la chronologie apparaît quand une contradiction est tranchée.</p>
	{:else}
		<ul class="cas">
			{#each CAS as c (c.classement)}
				<li style:--teinte={LIBELLES[c.classement].couleur}>
					<b>{nombre(incident.impact.compteurs[c.classement])}</b>
					<span class="titre">{c.titre}</span>
					<span class="trace">{c.texte}</span>
				</li>
			{/each}
		</ul>

		{#if vue.bandes.length}
			<figure>
				<svg viewBox="0 0 {L} {H}" preserveAspectRatio="none" role="group" aria-label="Réponses par période, du {vue.debut} au {vue.fin}">
					{#each vue.bandes as b, i (i)}
						{@const x = (i * L) / vue.bandes.length}
						{@const w = L / vue.bandes.length}
						<g role="button" tabindex="0" aria-pressed={choisie === i} class="bande" class:choisie={choisie === i}
							aria-label="Du {b.du} au {b.au} : {b.total} réponses"
							onclick={() => (choisie = choisie === i ? null : i)} onkeydown={(e) => clavier(e, i)}>
							<rect class="fond" x={x} y="0" width={w} height={H} />
							{#each CLASSEMENTS as c, k (c)}
								{#if b.compteurs[c]}
									{@const dessous = CLASSEMENTS.slice(0, k).reduce((s, d) => s + b.compteurs[d], 0)}
									<rect x={x + 1} width={w - 2} y={H - ((dessous + b.compteurs[c]) / vue.max) * (H - 8)}
										height={(b.compteurs[c] / vue.max) * (H - 8)} fill={LIBELLES[c].couleur} />
								{/if}
							{/each}
						</g>
					{/each}
					{#each reperes as r (r.genre + r.date)}
						<line x1={r.position * L} x2={r.position * L} y1="0" y2={H} stroke={REPERES[r.genre]} stroke-width="2"
							stroke-dasharray={r.genre === 'remediation' ? '3 4' : ''} vector-effect="non-scaling-stroke" aria-hidden="true" />
					{/each}
				</svg>
				<figcaption>
					<span class="mono">{vue.debut}</span>
					<span class="mono">{vue.fin}</span>
				</figcaption>
			</figure>
		{:else}
			<p class="vide">Aucune réponse datée : rien ne peut être placé dans le temps.</p>
		{/if}

		<ul class="reperes" aria-label="Dates clés">
			{#each reperes.filter((r) => r.genre !== 'remediation') as r (r.genre + r.date)}
				<li style:--teinte={REPERES[r.genre]}><span class="pastille">{NOMS[r.genre]}</span> <span class="mono">{r.date}</span></li>
			{/each}
			{#if vue.effetInconnu}<li style:--teinte={REPERES.effet}><span class="pastille">Prise d’effet</span> <span class="inconnu">date inconnue</span></li>{/if}
			{#if reperes.some((r) => r.genre === 'remediation')}
				<li style:--teinte={REPERES.remediation}><span class="pastille">Corrections</span>
					<span class="mono">{reperes.filter((r) => r.genre === 'remediation').map((r) => r.date).join(', ')}</span></li>
			{/if}
		</ul>

		<div class="details" aria-live="polite">
			{#if bande}
				<h3>Du {bande.du} au {bande.au} · {nombre(bande.total)} réponses</h3>
				<ul class="compte">
					{#each CLASSEMENTS.filter((c) => bande.compteurs[c]) as c (c)}
						<li><span class="pastille" style:--teinte={LIBELLES[c].couleur}>{LIBELLES[c].court}</span> <span class="mono">{nombre(bande.compteurs[c])}</span></li>
					{/each}
				</ul>
			{:else}
				<p class="trace">Choisissez une période pour voir ses verdicts. Les couleurs viennent du moteur, sans nouveau calcul.</p>
			{/if}
		</div>

		<div class="inconnues">
			<h3>Date inconnue</h3>
			{#if vue.sansDate.total}
				<p>{nombre(vue.sansDate.total)} réponses sans date valide, jamais placées sur l’axe :
					{CLASSEMENTS.filter((c) => vue.sansDate[c]).map((c) => `${nombre(vue.sansDate[c])} ${LIBELLES[c].court.toLowerCase()}`).join(', ')}.</p>
			{:else}<p class="trace">Toutes les réponses sont datées.</p>{/if}
			{#if vue.sources.length}
				<p class="trace">Les sources n’ont pas de date, seulement une version :
					{vue.sources.map((s) => s.libelle.replace(/^Source /, '')).join(' ; ')}.</p>
			{/if}
		</div>
	{/if}
</section>

<style>
	.cas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.6rem; }
	.cas li { display: grid; gap: 0.15rem; padding: 0.7rem 0.8rem; border-radius: 0.65rem; background: var(--fond); border-top: 3px solid var(--teinte); }
	.cas b { font: 700 1.4rem/1.1 var(--police-code); color: var(--teinte); }
	.cas .titre { font-weight: 600; font-size: 0.88rem; }
	.cas .trace { font-size: 0.78rem; }
	figure { margin: 0; }
	svg { display: block; width: 100%; height: 11rem; border-radius: 0.6rem; background: var(--fond); }
	.bande { cursor: pointer; outline: none; }
	.bande .fond { fill: transparent; }
	.bande:hover .fond, .bande:focus-visible .fond, .bande.choisie .fond { fill: color-mix(in srgb, var(--encre) 9%, transparent); }
	.bande:focus-visible .fond { stroke: var(--accord); stroke-width: 2; vector-effect: non-scaling-stroke; }
	figcaption { display: flex; justify-content: space-between; color: var(--discret); padding-top: 0.25rem; }
	.reperes, .compte { display: flex; flex-wrap: wrap; gap: 0.4rem 1.2rem; font-size: 0.85rem; }
	.details, .inconnues { display: grid; gap: 0.35rem; }
	@media (max-width: 900px) { .cas { grid-template-columns: 1fr 1fr; } }
	@media (max-width: 420px) { svg { height: 8rem; } }
</style>
