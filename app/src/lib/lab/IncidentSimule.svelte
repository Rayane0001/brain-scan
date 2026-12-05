<script lang="ts">
	import { progression, type Correction } from '@brainscan/moteur/rappel/index.ts';
	import { cycleIncident, ETAPES, prochaineAction } from '#lib/rappel/centre/cycle.ts';
	import Badge from '#lib/rappel/centre/kit/Badge.svelte';
	import Confirmer from '#lib/rappel/centre/kit/Confirmer.svelte';
	import Etapes from '#lib/rappel/centre/kit/Etapes.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import Liste from '#lib/rappel/centre/kit/Liste.svelte';
	import Tiroir from '#lib/rappel/centre/kit/Tiroir.svelte';
	import { cibleCorrection, ETATS, ORDRE_ETATS } from '#lib/rappel/centre/libelles.ts';
	import Proposition from '#lib/rappel/centre/Proposition.svelte';
	import type { Lab } from './lab.svelte.ts';

	// Every button calls the engine's reducer; refused transitions stay clickable here so the refusal can be seen.
	let { lab }: { lab: Lab } = $props();
	let choisi = $state<string | null>(null);
	let tiroir = $state(false);
	let confirmer = $state(false);
	let motif = $state('');
	let injectee = $state('{"objet": "Mise à jour", "corps": "Ancienne valeur 20, nouvelle {{VALEUR}}. {{SOURCE}}"}');
	let raisons = $state.raw<string[]>([]);

	const incident = $derived(Object.values(lab.registre.incidents).at(-1));
	const corrections = $derived(incident ? Object.values(incident.corrections) : []);
	const compte = $derived(incident ? progression(incident) : null);
	const cycle = $derived(incident ? cycleIncident(incident, lab.registre, false) : null);
	const correction = $derived(choisi && incident ? incident.corrections[choisi] ?? null : null);
	const filtres = ORDRE_ETATS.map((e) => ({ id: e, libelle: ETATS[e].texte, test: (c: Correction) => c.etat === e }));

	const ouvrir = (c: Correction) => { choisi = c.id; raisons = []; tiroir = true; };
	function proposer(c: Correction, brut: 'secours' | 'injecte') {
		let sortie: unknown = 'secours';
		if (brut === 'injecte') {
			try { sortie = JSON.parse(injectee); } catch { sortie = injectee; }
		}
		raisons = lab.proposer(c, sortie);
	}
	function toutRediger() {
		for (const c of corrections) if (c.etat === 'a_rediger') lab.proposer(lab.registre.incidents[c.incident].corrections[c.id], 'secours');
	}
</script>

{#if !incident || !compte || !cycle}
	<Etat genre="vide" titre="Aucun incident simulé">
		<p>Lancez la simulation : l’incident s’ouvre à partir de l’impact calculé.</p>
		<button class="discret" onclick={() => lab.ouvrir()}>Ouvrir l’incident depuis l’impact</button>
	</Etat>
{:else}
	<div class="bloc-tete">
		<h3>{incident.id} · {incident.statut === 'ouvert' ? 'ouvert' : 'clos'}</h3>
		<span class="synthetique">Simulation</span>
	</div>
	<Etapes etapes={ETAPES} faites={cycle.faites} courante={cycle.courante} libelle="Cycle de l’incident simulé" />
	<p class="suivante"><b>Prochaine action :</b> {prochaineAction(incident, cycle)}</p>
	<ul class="compteurs" data-testid="progression">
		{#each ORDRE_ETATS as e (e)}{#if compte[e]}<li><Badge libelle={ETATS[e]} compte={compte[e]} /></li>{/if}{/each}
	</ul>
	<div class="actions">
		<button class="discret" onclick={toutRediger} disabled={!compte.a_rediger}>Tout rédiger (secours)</button>
		<button class="discret" onclick={() => (confirmer = true)}>Approuver les propositions…</button>
		<button class="discret" onclick={() => lab.changerDecision()}>Changer la décision (nouvelle version)</button>
		<button class="discret" onclick={() => lab.appliquer({ type: 'clore', incident: incident.id })}>Clore</button>
	</div>
	{#if lab.refus}<p role="alert" data-testid="refus">Refusé par le moteur : {lab.refus}</p>{/if}

	<Liste items={corrections} nom="corrections" {filtres} texte={cibleCorrection} cle={(c) => c.id}>
		{#snippet ligne(c)}
			<div class="ligne">
				<button class="lien" onclick={() => ouvrir(c)}>{cibleCorrection(c)}</button>
				<Badge libelle={ETATS[c.etat]} />
			</div>
		{/snippet}
	</Liste>

	<Confirmer bind:ouvert={confirmer} titre="Approuver les propositions" action="Approuver {compte.proposee}" permis={compte.proposee > 0}
		onconfirmer={() => lab.appliquer({ type: 'approuverTout', incident: incident.id, version: incident.version })}>
		<p>{compte.proposee} correction{compte.proposee > 1 ? 's' : ''} proposée{compte.proposee > 1 ? 's' : ''} sur la décision v{incident.version} seront approuvées. Rien n’est envoyé.</p>
	</Confirmer>

	<Tiroir bind:ouvert={tiroir} titre={correction ? cibleCorrection(correction) : 'Correction'}>
		{#if correction}
			<Proposition {correction} />
			{#if raisons.length}<p role="alert">Validation : {raisons.join(' ')}</p>{/if}
			{#if lab.refus}<p role="alert">Refusé par le moteur : {lab.refus}</p>{/if}
			<div class="actions">
				<button class="discret" onclick={() => proposer(correction, 'secours')}>Rédiger (secours)</button>
				<button class="discret" onclick={() => lab.appliquer({ type: 'approuver', id: correction.id, version: incident.version })}>Approuver</button>
				<button class="discret" onclick={() => lab.appliquer({ type: 'revue', id: correction.id })}>Revue manuelle</button>
				<button class="discret" onclick={() => lab.appliquer({ type: 'envoyer', id: correction.id })}>Envoi simulé</button>
			</div>
			<label class="motif">Motif du rejet <input bind:value={motif} /></label>
			<button class="discret" onclick={() => lab.appliquer({ type: 'rejeter', id: correction.id, motif })}>Rejeter</button>
			<details>
				<summary>Tests de garde-fous</summary>
				<label>Sortie injectée <textarea rows="3" bind:value={injectee}></textarea></label>
				<div class="actions">
					<button class="discret" onclick={() => proposer(correction, 'injecte')}>Proposer la sortie injectée</button>
					<button class="discret" onclick={() => lab.appliquer({ type: 'approuver', id: correction.id, version: incident.version - 1 })}>Approuver avec une version périmée</button>
				</div>
			</details>
		{/if}
	</Tiroir>
{/if}

<style>
	h3 { margin: 0; font-size: 0.95rem; overflow-wrap: anywhere; }
	.suivante { margin: 0.9rem 0 0.5rem; }
	.compteurs { display: flex; flex-wrap: wrap; gap: 0.4rem; }
	.motif { display: grid; gap: 0.3rem; margin: 1rem 0 0.4rem; }
	textarea { width: 100%; box-sizing: border-box; font: 0.8rem var(--police-code); color: var(--encre); background: var(--fond); border: 1px solid var(--surface-2); }
</style>
