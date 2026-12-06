<script lang="ts">
	import { l } from '#lib/traduire.ts';
	import { page } from '$app/state';
	import type { Incident } from '@brainscan/moteur/rappel/index.ts';
	import type { Session } from '#lib/panneau/session.svelte.ts';
	import { CorrectifDocument, RapportIncident } from '#lib/rappel/ia/index.ts';
	import Tiroir from './kit/Tiroir.svelte';
	import CorrectionRappel from '#lib/rappel/CorrectionRappel.svelte';
	import { lien } from './bandeau.svelte.ts';
	import { cycleIncident, ETAPES, prochaineAction } from './cycle.ts';
	import { cibleCorrection } from './libelles.ts';
	import Confirmer from './kit/Confirmer.svelte';
	import Etapes from './kit/Etapes.svelte';
	import Liste from './kit/Liste.svelte';

	let { incident, session }: { incident: Incident; session: Session } = $props();
	const fait = $derived(session.faits.find((f) => f.id === incident.fait));
	const actif = $derived(session.incidentsActifs.some((i) => i.id === incident.id));
	const ouvert = $derived(actif && incident.statut === 'ouvert');
	const aConfirmer = $derived(ouvert && session.aConfirmer(incident.fait));
	const corrections = $derived(Object.values(incident.corrections));
	// Session verification is scoped to the selected fact: keep the panel aligned with this incident.
	$effect(() => { if (session.selection !== incident.fait) session.selectionner(incident.fait); });
	const verification = $derived(session.incidentChoisi?.id === incident.id ? session.resultatsVerification : []);
	const cycle = $derived(cycleIncident(incident, session.registre, verification.length > 0 && verification.every((v) => v.ok)));
	const corpus = $derived(page.url.searchParams.get('corpus') ?? page.data.cerveau ?? 'nordia');
	const vue = $derived(page.url.searchParams.get('vue'));
	let preuve = $state('');
	let preuveOuverte = $state(false);
	const source = $derived(session.donnees.sections.find((s) => `section:${s.id}` === preuve));
	const recu = $derived(incident.impact.recus.find((r) => `recu:${r.recu.id}` === preuve));
	let confirmation = $state<'approuver' | 'envoyer' | 'clore' | 'rouvrir' | null>(null);
	const actions = {
		approuver: { titre: 'Approuver les corrections proposées', note: 'Les textes approuvés restent à transmettre ou à reporter dans leur document.', faire: () => session.toutApprouver(incident.fait) },
		envoyer: { titre: 'Simuler les envois approuvés', note: 'Les envois sont inscrits dans la session. Aucun message réel n’est envoyé.', faire: () => session.envoyerTout(incident.fait) },
		clore: { titre: 'Clore l’incident', note: 'La décision et les preuves restent consultables après la clôture.', faire: () => session.clore(incident.id) },
		rouvrir: { titre: 'Rouvrir la décision', note: 'Le fait redevient contradictoire. Les corrections en attente deviennent obsolètes.', faire: () => session.rouvrir(incident.fait) }
	};
	const fin = $derived(confirmation && actions[confirmation]);
</script>

<section class="bloc" aria-labelledby="decision">
	<div class="bloc-tete"><h2 id="decision">{fait?.sujet ?? incident.fait}</h2><strong>{incident.statut === 'ouvert' ? 'Ouvert' : 'Clos'} · v{incident.version}</strong></div>
	<p><strong>{incident.resolution.valeur} {fait?.unite}</strong> · {incident.resolution.nature === 'correction' ? 'Correction' : 'Changement de règle'}</p>
	<p class="discret-texte">Décision {incident.resolution.decision} · {incident.resolution.par}
		{#if incident.resolution.effetLe} · En vigueur le {incident.resolution.effetLe}{/if}</p>
	<Etapes etapes={ETAPES} faites={cycle.faites} courante={cycle.courante} libelle="Cycle de l’incident" />
	<p>{aConfirmer ? 'Confirmer la décision proposée par l’IA.' : prochaineAction(incident, cycle)}</p>
	<div class="actions">
		<a href={lien('/scan/rappel/impact', page.url, { incident: incident.id })}>Voir l’impact</a>
		<a href={lien('/scan/rappel/recus', page.url, { incident: incident.id })}>Voir les reçus classés</a>
	</div>
</section>
<section class="bloc" aria-labelledby="corrections">
	<h2 id="corrections">Corrections</h2>
	{#if session.message}<p role="alert">{session.message}</p>{/if}
	{#if session.panne}<p role="status">{session.panne}</p>{/if}
	<div class="actions">
		{#if aConfirmer}
			<button onclick={() => session.confirmer(incident.fait)}>Confirmer la décision</button>
		{:else if ouvert}
			<button disabled={!corrections.some((c) => c.etat === 'proposee')} onclick={() => confirmation = 'approuver'}>Tout approuver</button>
			<button disabled={!corrections.some((c) => c.etat === 'approuvee' && c.cible.type === 'personne')} onclick={() => confirmation = 'envoyer'}>Simuler les envois</button>
			<button disabled={!cycle.faites[6]} onclick={() => confirmation = 'clore'}>Clore le rappel</button>
		{/if}
		{#if actif}
			<button class="discret" onclick={() => session.verifier()}>Vérifier l’assistant</button>
			<button class="discret" onclick={() => confirmation = 'rouvrir'}>Rouvrir la décision</button>
		{/if}
	</div>
	{#if verification.length}
		<ul aria-label="Résultats de vérification">
			{#each verification as v (v.nom)}
				<li class="ligne">{v.ok ? '✓ Réussi' : '▲ Écart'} · {session.faits.find((f) => f.id === v.nom)?.sujet ?? v.nom} · {v.obtenu}</li>
			{/each}
		</ul>
	{/if}
	<Liste items={corrections} nom="corrections" cle={(c) => c.id} texte={cibleCorrection}>
		{#snippet ligne(c)}
			{@const section = c.cible.type === 'page' ? session.donnees.sections.find((s) => c.cible.type === 'page' && s.id === c.cible.section) : null}
			<div class="correction">
				{#if section}<a href={l(section.url)} target="_blank" rel="noreferrer">{section.page} · {section.titre}</a>{:else}<strong>{cibleCorrection(c)}</strong>{/if}
				<CorrectionRappel {session} correction={c} faitId={incident.fait} lectureSeule={!ouvert || !!aConfirmer} deplie />
				{#if section}
					<details>
						<summary>Voir le diff du document</summary>
						<CorrectifDocument {incident} donnees={session.donnees} section={section.id} {corpus} {vue} approuvee={c.etat === 'approuvee'}
							onapprouver={ouvert && !aConfirmer && c.etat === 'proposee' ? (patch, mode) => session.approuverCorrectif(c, patch, mode) : undefined} />
					</details>
				{/if}
			</div>
		{/snippet}
	</Liste>
</section>
<section class="bloc" aria-label="Rapport d’incident">
	<RapportIncident {incident} donnees={session.donnees} recus={incident.impact.recus.map((r) => r.recu)}
		{corpus} {vue} onpreuve={(ref) => { preuve = ref; preuveOuverte = true; }} />
</section>
<Tiroir bind:ouvert={preuveOuverte} titre="Preuve du rapport">
	{#if source}<a href={l(source.url)} target="_blank" rel="noreferrer">{source.page} · {source.titre}</a>
	{:else if recu}<p>{recu.preuve}</p>
	{:else}<p>{preuve}</p><a href={lien('/scan/rappel/impact', page.url, { incident: incident.id })}>Voir l’impact</a>{/if}
</Tiroir>

{#if fin}
	<Confirmer ouvert titre={fin.titre} action="Confirmer" onfermer={() => confirmation = null} onconfirmer={fin.faire}><p>{fin.note}</p></Confirmer>
{/if}

<style>
	.correction { padding: .8rem; overflow-wrap: anywhere; }
	.actions { margin-bottom: .9rem; }
</style>
