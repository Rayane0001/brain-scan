<script lang="ts">
	import { BIBLIOTHEQUE, importerScenario, type ModeleScenario, type ScenarioEchange } from '@brainscan/moteur/rappel/index.ts';
	import { tick, untrack } from 'svelte';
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
	import { pluriel } from '../centre/libelles.ts';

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

	let survol = $state(false);
	// A file picked or dropped: read and checked first, loaded only once the visitor has seen what it holds.
	async function lire(fichier: File | undefined, input?: HTMLInputElement) {
		survol = false;
		if (!fichier) return;
		messageExport = null;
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
			if (input) input.value = '';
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

	// One click from a checked file to its result: receipts in the file are analysed as they are, otherwise a set is generated.
	async function chargerEtAnalyser() {
		const avecRecus = !!attente?.recus.length;
		confirmerImport();
		if (avecRecus) await montrerResultat();
		else await lancerImport();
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

	// Sync: deferred $effect could overwrite taille after the user already changed Lancement.
	untrack(() => { if (!lab.synthese && lab.scenario?.resolution.par === 'lab') choisirModele(initial); });
</script>

<article class="ui exploration studio" aria-labelledby="studio-titre">
	<header>
		<p class="etiquette">Laboratoire · données simulées</p>
		<h1 id="studio-titre">Studio de scénarios</h1>
		<p>Choisissez un cas et lancez : le moteur fabrique des réponses d’IA fictives, puis montre quoi corriger et qui prévenir.</p>
	</header>

	<section aria-labelledby="bibliotheque-titre">
		<h2 id="bibliotheque-titre">Choisir un cas</h2>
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
		<h2 id="echange-titre">Ou votre propre scénario</h2>
		<div class="fichiers">
			<label class="depot" class:survol
				ondragover={(e) => { e.preventDefault(); survol = true; }} ondragleave={() => (survol = false)}
				ondrop={(e) => { e.preventDefault(); void lire(e.dataTransfer?.files[0]); }}>
				<b>Déposez un fichier JSON</b>
				<span>ou cliquez pour le choisir</span>
				<input class="sr" type="file" accept="application/json,.json" onchange={(e) => void lire(e.currentTarget.files?.[0], e.currentTarget)} />
			</label>
			<button class="discret" onclick={exporter} disabled={!scenarioActif}>Télécharger le cas affiché comme modèle</button>
		</div>
		{#if erreursImport.length}
			<ul role="alert">{#each erreursImport as erreur, i (i)}<li>{erreur}</li>{/each}</ul>
		{/if}
		{#if attente}
			<div class="apercu" role="status">
				<h3>Aperçu · {nomFichier}</h3>
				<p>{pluriel(attente.donnees.faits.length, 'fait')} · {pluriel(attente.donnees.sections.length, 'page')} · {attente.recus.length ? pluriel(attente.recus.length, 'réponse') : 'réponses à générer'}</p>
				<p>Décision : {attente.resolution.valeur} · {attente.resolution.nature} · {attente.resolution.decideLe}</p>
				<div class="actions">
					<button onclick={() => void chargerEtAnalyser()}>Charger et analyser</button>
					<button class="discret" onclick={() => (attente = null)}>Annuler</button>
				</div>
			</div>
		{/if}
		{#if messageExport}<p class="note" role="status">{messageExport}</p>{/if}
		{#if erreurExport}<p role="alert">{erreurExport}</p>{/if}
	</section>

	{#if impact && source}
		{@const c = impact.compteurs}
		<section aria-labelledby="studio-resultat" id="studio-resultat">
			<h2 id="studio-resultat">Résultat</h2>
			<!-- The whole outcome in one sentence, before any chart. -->
			<p class="bilan" data-testid="bilan-simulation">
				Sur {impact.recus.length.toLocaleString('fr-FR')} réponses rejouées :
				<b class="faux">{c.errone.toLocaleString('fr-FR')} fausses, à corriger</b> ·
				<b class="bon">{(c.juste + c.perime + c.exception + c.deja_corrige).toLocaleString('fr-FR')} à laisser</b> ·
				<b>{(c.incertain + c.invalide).toLocaleString('fr-FR')} à relire par un humain</b>.
			</p>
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
	.fichiers { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem; }
	.depot { display: grid; gap: 0.15rem; min-width: min(100%, 18rem); padding: 0.9rem 1.2rem; text-align: center; cursor: pointer; border: 1px dashed var(--neutre); }
	.depot span { font-size: 0.85rem; color: var(--discret); }
	.depot:hover, .depot.survol, .depot:focus-within { border-color: var(--accord); background: var(--fond); }
	.bilan { font-size: 1.05rem; line-height: 1.5; }
	.bilan .faux { color: var(--conflit); }
	.bilan .bon { color: var(--accord); }
	.apercu { display: grid; gap: 0.55rem; padding: 0.9rem; background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); }
	.apercu h3 { font-size: 0.95rem; }
	.note { color: var(--discret); font-size: 0.85rem; }
	.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; }
	.actions > span { font-size: 0.82rem; color: var(--discret); }
	@media (prefers-reduced-motion: reduce) {
		.studio *, .studio *::before { scroll-behavior: auto !important; transition: none !important; animation: none !important; }
	}
</style>
