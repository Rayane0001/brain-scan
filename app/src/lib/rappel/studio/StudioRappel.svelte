<script lang="ts">
	import { BIBLIOTHEQUE, importerScenario, type ModeleScenario, type ScenarioEchange } from '@brainscan/moteur/rappel/index.ts';
	import { tick } from 'svelte';
	import Chronologie from '#lib/lab/Chronologie.svelte';
	import FormScenario from '#lib/lab/FormScenario.svelte';
	import Lancement from '#lib/lab/Lancement.svelte';
	import IncidentSimule from '#lib/lab/IncidentSimule.svelte';
	import type { Lab } from '#lib/lab/lab.svelte.ts';
	import { melangeParDefaut } from '#lib/lab/lab.svelte.ts';
	import Onglets from '#lib/rappel/centre/kit/Onglets.svelte';
	import ExplorateurRecus from '../exploration/ExplorateurRecus.svelte';
	import ImpactIntelligence from '../exploration/ImpactIntelligence.svelte';
	import Bibliotheque from './Bibliotheque.svelte';
	import { preparerExportScenario } from './echange.ts';
	import { formulaireDepuisScenario } from './scenario.ts';

	let { lab }: { lab: Lab } = $props();
	const initial = BIBLIOTHEQUE[0];
	if (!initial) throw new Error('La bibliothèque de scénarios est vide.');
	let modeleId = $state(initial.id);
	let importee = $state(false);
	let nomFichier = $state('');
	let attente = $state<ScenarioEchange | null>(null);
	let erreursImport = $state<string[]>([]);
	let messageExport = $state<string | null>(null);
	let erreurExport = $state<string | null>(null);
	let onglet = $state('impact');
	let initialisationFaite = false;

	const modeleActif = $derived(BIBLIOTHEQUE.find((m) => m.id === modeleId) ?? initial);
	const scenarioActif = $derived(lab.scenario);
	const formulaire = $derived(formulaireDepuisScenario(modeleActif.construire()));
	const impact = $derived(lab.impact?.resultat);
	const source = $derived.by(() => {
		const donnees = lab.donnees;
		const synthese = lab.synthese;
		if (!donnees || !synthese || synthese.pour !== lab.scenario) return null;
		return {
			genre: 'simulation' as const,
			libelle: importee ? 'Scénario importé' : 'Simulation du scénario',
			donnees: { ...donnees, liens: [] },
			recus: synthese.resultat.recus,
			registre: lab.registre
		};
	});

	function viderResultats() {
		lab.synthese = null;
		lab.index = null;
		lab.impact = null;
		lab.registre = { incidents: {}, journal: [] };
		lab.erreur = null;
		lab.erreurImpact = null;
		lab.refus = null;
		onglet = 'impact';
	}

	function choisirModele(modele: ModeleScenario) {
		const construit = modele.construire();
		modeleId = modele.id;
		importee = false;
		attente = null;
		erreursImport = [];
		lab.scenario = { donnees: construit.donnees, resolution: construit.resolution };
		const form = formulaireDepuisScenario(construit);
		if (form) lab.form = form;
		lab.erreursScenario = [];
		lab.graine = construit.parametres.graine;
		lab.taille = construit.parametres.taille;
		lab.melange = { ...construit.parametres.melange };
		viderResultats();
	}

	async function previsualiser(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const fichier = input.files?.[0];
		if (!fichier) return;
		nomFichier = fichier.name;
		attente = null;
		erreursImport = [];
		try {
			const resultat = importerScenario(await fichier.text());
			if (resultat.ok) attente = resultat.scenario;
			else erreursImport = resultat.erreurs;
		} catch (e) {
			erreursImport = [`Lecture impossible : ${e instanceof Error ? e.message : String(e)}`];
		} finally {
			input.value = '';
		}
	}

	function confirmerImport() {
		if (!attente) return;
		const echange = attente;
		const scenario = { donnees: echange.donnees, resolution: echange.resolution };
		lab.scenario = scenario;
		const form = formulaireDepuisScenario(scenario);
		if (form) lab.form = form;
		lab.erreursScenario = [];
		if (echange.parametres) {
			lab.graine = echange.parametres.graine;
			lab.taille = echange.parametres.taille;
			lab.melange = { ...echange.parametres.melange };
		} else {
			lab.taille = echange.recus.length || 1000;
			lab.melange = { ...melangeParDefaut };
		}
		viderResultats();
		importee = true;
		attente = null;
		if (echange.recus.length) {
			lab.synthese = {
				pour: scenario,
				graine: lab.graine,
				resultat: { donnees: echange.donnees, recus: echange.recus, categories: [] }
			};
			lab.analyser();
			if (!lab.erreurImpact) lab.ouvrir();
		}
	}

	async function montrerResultat() {
		if (!lab.impact) return;
		onglet = 'impact';
		await tick();
		document.getElementById('studio-resultat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	async function lancerModele() {
		lab.generer();
		if (lab.erreur) return;
		lab.analyser();
		if (lab.erreurImpact) return;
		lab.registre = { incidents: {}, journal: [] };
		lab.ouvrir();
		await montrerResultat();
	}

	async function lancerImport(regenerer = false) {
		if (regenerer || !lab.synthese) lab.generer();
		if (lab.erreur) return;
		lab.analyser();
		if (lab.erreurImpact) return;
		lab.registre = { incidents: {}, journal: [] };
		lab.ouvrir();
		if (regenerer) importee = false;
		await montrerResultat();
	}

	function exporter() {
		erreurExport = null;
		try {
			if (!scenarioActif) throw new Error('Aucun scénario valide à exporter.');
			const synthese = lab.synthese?.pour === scenarioActif ? lab.synthese : null;
			const jeuMalforme = synthese?.resultat.categories.includes('malforme') ?? false;
			const recus = synthese && !jeuMalforme ? synthese.resultat.recus : [];
			const { texte, avertissement } = preparerExportScenario({
				donnees: scenarioActif.donnees,
				resolution: scenarioActif.resolution,
				parametres: { graine: lab.graine, taille: lab.taille, melange: $state.snapshot(lab.melange) },
				recus
			});
			const blob = new Blob([texte], { type: 'application/json;charset=utf-8' });
			const url = URL.createObjectURL(blob);
			const lien = document.createElement('a');
			lien.href = url;
			lien.download = `rappel-${scenarioActif.resolution.fait}.json`;
			lien.click();
			setTimeout(() => URL.revokeObjectURL(url), 0);
			messageExport = jeuMalforme
				? 'Les reçus mal formés ne sont pas exportés; les réglages et la graine permettent de les régénérer.'
				: avertissement;
		} catch (e) {
			erreurExport = e instanceof Error ? e.message : String(e);
		}
	}

	const sujets = $derived(impact?.recus.length ?? 0);
	const ongletsResultat = $derived([
		{ id: 'impact', libelle: 'Impact', compte: sujets },
		{ id: 'recus', libelle: 'Reçus', compte: sujets },
		{ id: 'incident', libelle: 'Incident simulé', compte: lab.registre.journal.length }
	]);

	$effect(() => {
		if (initialisationFaite) return;
		initialisationFaite = true;
		if (!lab.synthese && lab.scenario?.resolution.par === 'lab') choisirModele(initial);
	});
</script>

<article class="ui exploration studio" aria-labelledby="studio-titre">
	<header>
		<p class="etiquette">Mode avancé · simulation locale</p>
		<h1 id="studio-titre">Studio de scénarios</h1>
		<p>Rejouez une décision sur des reçus reproductibles, puis suivez chaque résultat du moteur.</p>
	</header>

	<section aria-labelledby="bibliotheque-titre">
		<div class="section-tete"><h2 id="bibliotheque-titre">Bibliothèque · 6 cas indépendants</h2><button class="discret" onclick={exporter} disabled={!scenarioActif}>Exporter JSON</button></div>
		{#if !importee}
			<Bibliotheque actif={modeleId} onchoisir={choisirModele} />
			{#if formulaire}
				<details class="personnaliser">
					<summary>Personnaliser ce cas</summary>
					<Chronologie {lab} />
					<FormScenario {lab} />
				</details>
			{:else}
				<p class="note">Ce cas conserve plusieurs valeurs distinctes. Choisissez un autre cas pour l’éditer avec le formulaire; le scénario complet reste intact à l’exécution.</p>
			{/if}
			{#if formulaire}
				<Lancement {lab} onlance={montrerResultat} />
			{:else}
				<div class="actions"><button onclick={lancerModele}>Générer et analyser ce cas</button><span>Graine {lab.graine} · {lab.taille.toLocaleString('fr-FR')} réponses</span></div>
			{/if}
		{:else}
			<div class="section-tete">
				<p class="note">Scénario chargé : {scenarioActif?.resolution.fait ?? 'aucun'} · {scenarioActif?.resolution.valeur ?? ''} · graine {lab.graine}.</p>
				<button class="discret" onclick={() => choisirModele(modeleActif)}>Retour à la bibliothèque</button>
			</div>
			{#if lab.synthese?.pour === scenarioActif}
				<div class="actions">
					<button class="discret" onclick={() => void lancerImport(true)}>Régénérer un jeu synthétique</button>
					<span>{lab.synthese.resultat.recus.length.toLocaleString('fr-FR')} reçus du fichier</span>
				</div>
			{:else}
				<div class="actions"><button onclick={() => void lancerImport()}>Générer et analyser le scénario</button></div>
			{/if}
		{/if}
		{#if lab.erreur || lab.erreurImpact}<p role="alert">{lab.erreur ?? lab.erreurImpact}</p>{/if}
	</section>

	<section aria-labelledby="echange-titre" class="echange">
		<h2 id="echange-titre">Importer un scénario</h2>
		<label class="fichier">Choisir un fichier JSON
			<input type="file" accept="application/json,.json" onchange={previsualiser} />
		</label>
		{#if erreursImport.length}
			<ul role="alert">{#each erreursImport as erreur, i (i)}<li>{erreur}</li>{/each}</ul>
		{/if}
		{#if attente}
			<div class="apercu" role="status">
				<h3>Aperçu · {nomFichier}</h3>
				<p>{attente.donnees.faits.length} faits · {attente.donnees.sections.length} sources · {attente.recus.length} reçus inclus</p>
				<p>Décision : {attente.resolution.valeur} · {attente.resolution.nature} · {attente.resolution.decideLe}</p>
				<button onclick={confirmerImport}>Charger ce scénario</button>
			</div>
		{/if}
		{#if messageExport}<p class="note" role="status">{messageExport}</p>{/if}
		{#if erreurExport}<p role="alert">{erreurExport}</p>{/if}
	</section>

	{#if impact && source}
		<section aria-labelledby="studio-resultat" id="studio-resultat">
			<h2 id="studio-resultat">Résultat · {impact.recus.length.toLocaleString('fr-FR')} reçus</h2>
			<Onglets libelle="Résultat du scénario" bind:actif={onglet} onglets={ongletsResultat}>
				{#snippet children(actif)}
					{#if actif === 'impact'}<ImpactIntelligence {source} />
					{:else if actif === 'recus'}<ExplorateurRecus {source} />
					{:else}<IncidentSimule {lab} />{/if}
				{/snippet}
			</Onglets>
		</section>
	{/if}
</article>

<style>
	.studio { display: grid; gap: 1.2rem; }
	.studio header { display: grid; gap: 0.35rem; }
	.studio h1, .studio h2, .studio h3, .studio p { margin: 0; }
	.studio h1 { font-size: clamp(1.7rem, 3vw, 2.4rem); }
	.studio h2 { font-size: 1.05rem; }
	.studio section { display: grid; gap: 0.85rem; min-width: 0; }
	.section-tete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.7rem; }
	.personnaliser { border-top: 1px solid var(--surface-2); padding-top: 0.7rem; }
	.personnaliser summary { cursor: pointer; min-height: 2.5rem; display: flex; align-items: center; }
	.echange { border-top: 1px solid var(--surface-2); padding-top: 1rem; }
	.fichier { display: grid; gap: 0.35rem; max-width: 28rem; }
	.fichier input { min-height: 2.75rem; }
	.apercu { display: grid; gap: 0.55rem; padding: 0.9rem; background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); }
	.apercu h3 { font-size: 0.95rem; }
	.note { color: var(--discret); font-size: 0.85rem; }
	.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; }
	.actions > span { font-size: 0.82rem; color: var(--discret); }
	@media (prefers-reduced-motion: reduce) {
		.studio *, .studio *::before { scroll-behavior: auto !important; transition: none !important; animation: none !important; }
	}
</style>
