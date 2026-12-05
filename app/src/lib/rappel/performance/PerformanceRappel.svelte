<script lang="ts">
	import { onDestroy } from 'svelte';
	import Confirmer from '#lib/rappel/centre/kit/Confirmer.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import { mediane, p95 } from '#lib/lab/mesures.ts';
	import type { Lab } from '#lib/lab/lab.svelte.ts';
	import type { MessageBenchmark, MesureBenchmark, RequeteWorker } from './benchmark.ts';

	let { lab }: { lab: Lab } = $props();
	type Serie = MesureBenchmark & { quand: string };
	const phases = [
		['generation', 'Génération'],
		['index', 'Index'],
		['impact', 'Impact'],
		['total', 'Total des phases']
	] as const;
	let taille = $state(1000);
	let essais = $state(5);
	let fait = $state(0);
	let enCours = $state(false);
	let arretDemande = $state(false);
	let confirmer = $state(false);
	let erreur = $state<string | null>(null);
	let statut = $state<string | null>(null);
	let series = $state.raw<Serie[]>([]);
	let worker: Worker | null = null;
	let environnement = $state('');

	$effect(() => {
		environnement = `${navigator.userAgent} · ${navigator.hardwareConcurrency ?? '?'} cœurs logiques`;
	});

	function fermerWorker() {
		worker?.terminate();
		worker = null;
		enCours = false;
		arretDemande = false;
	}

	function recevoir({ data }: MessageEvent<MessageBenchmark>) {
		if (data.type === 'progres') {
			fait = data.fait;
			return;
		}
		if (data.type === 'erreur') {
			erreur = data.message;
			fermerWorker();
			return;
		}
		if (data.mesure.runs.total.length) {
			series = [{ ...data.mesure, quand: new Date().toLocaleTimeString('fr-FR') }, ...series];
		}
		statut = data.mesure.arrete
			? data.mesure.runs.total.length
				? `Arrêt demandé. ${data.mesure.runs.total.length} exécution(s) complète(s) conservée(s).`
				: 'Arrêté avant la première exécution complète.'
			: `${data.mesure.runs.total.length} exécution(s) terminée(s).`;
		fermerWorker();
	}

	function mesurer() {
		const scenario = lab.scenario;
		if (!scenario) {
			erreur = 'Construisez d’abord un scénario valide dans le Studio.';
			return;
		}
		erreur = null;
		statut = null;
		fait = 0;
		enCours = true;
		arretDemande = false;
		try {
			const request: RequeteWorker = {
				type: 'mesurer',
				scenario: structuredClone($state.snapshot(scenario)),
				taille,
				essais,
				graine: lab.graine,
				melange: structuredClone($state.snapshot(lab.melange))
			};
			worker = new Worker(new URL('./benchmark.worker.ts', import.meta.url), { type: 'module' });
			worker.onmessage = recevoir;
			worker.onerror = (event) => {
				erreur = event.message || 'Le worker de mesure a échoué.';
				fermerWorker();
			};
			worker.onmessageerror = () => {
				erreur = 'La réponse du worker de mesure est illisible.';
				fermerWorker();
			};
			worker.postMessage(request);
		} catch (e) {
			erreur = e instanceof Error ? e.message : String(e);
			fermerWorker();
		}
	}

	function demanderMesure() {
		if (taille === 100_000) confirmer = true;
		else mesurer();
	}

	function arreter() {
		if (!worker) return;
		arretDemande = true;
		worker.postMessage({ type: 'arreter' } satisfies RequeteWorker);
	}

	function ms(valeur: number) {
		return `${valeur.toFixed(valeur < 10 ? 2 : 0)} ms`;
	}

	onDestroy(fermerWorker);
</script>

<section class="ui performance" aria-labelledby="performance-titre" aria-busy={enCours}>
	<header>
		<p class="etiquette">Mode avancé · mesure locale</p>
		<h2 id="performance-titre">Performance du moteur</h2>
		<p>Chaque exécution regénère, indexe et analyse le même jeu déterministe dans un worker.</p>
	</header>

	<div class="champs">
		<label>Taille du jeu
			<select bind:value={taille} disabled={enCours}>
				{#each [100, 1000, 10000, 100000] as nombre (nombre)}
					<option value={nombre}>{nombre.toLocaleString('fr-FR')} réponses</option>
				{/each}
			</select>
		</label>
		<label>Nombre d’exécutions
			<select bind:value={essais} disabled={enCours}>
				{#each [1, 3, 5, 10, 20] as nombre (nombre)}<option value={nombre}>{nombre}</option>{/each}
			</select>
		</label>
		<label>Graine <input type="number" bind:value={lab.graine} disabled={enCours} /></label>
	</div>

	<div class="actions">
		{#if enCours}
			<button class="discret" onclick={arreter} disabled={arretDemande}>
				{arretDemande ? 'Arrêt après la phase en cours…' : 'Arrêter après la phase en cours'}
			</button>
		{:else}
			<button onclick={demanderMesure} data-testid="mesurer">Mesurer</button>
		{/if}
		<span class="note">Graine {lab.graine} · mélange courant du Studio</span>
	</div>

	{#if enCours}
		<p class="suivi" role="status">Exécutions terminées : {fait} / {essais}.</p>
	{/if}
	{#if statut}<p class="note" role="status">{statut}</p>{/if}
	{#if erreur}<Etat genre="erreur" titre="Mesure impossible"><p>{erreur}</p></Etat>{/if}

	<Confirmer bind:ouvert={confirmer} titre="Mesurer 100 000 réponses" action="Lancer la mesure" onconfirmer={mesurer}>
		<p>Chaque exécution génère, indexe et analyse 100 000 réponses dans un worker de ce navigateur.</p>
	</Confirmer>

	{#if series.length}
		<ol class="series" aria-label="Historique des mesures">
			{#each series as serie, i (serie.quand + i)}
				<li>
					<article>
						<header class="serie-tete">
							<h3>{serie.taille.toLocaleString('fr-FR')} réponses · {serie.runs.total.length} exécution(s)</h3>
							<span class="note">mesuré à {serie.quand}{i === 0 ? '' : ' · mesure antérieure'}</span>
						</header>
						<table>
							<thead><tr><th scope="col">Phase</th><th scope="col">Médiane</th><th scope="col">P95</th></tr></thead>
							<tbody>
								{#each phases as [cle, nom] (cle)}
									<tr class:total={cle === 'total'}><th scope="row">{nom}</th><td>{ms(mediane(serie.runs[cle]))}</td><td>{ms(p95(serie.runs[cle]))}</td></tr>
								{/each}
							</tbody>
						</table>
						<p class="note">
							{serie.affectes.toLocaleString('fr-FR')} réponses à corriger · {serie.uniques.toLocaleString('fr-FR')} destinataires uniques · graine {serie.graine}.
						</p>
					</article>
				</li>
			{/each}
		</ol>
	{/if}

	<p class="note env"><b>Environnement :</b> {environnement}</p>
	<p class="note">Mesures locales avec performance.now ; chaque phase exclut les pauses coopératives. P95 au rang le plus proche, peu significatif sous 20 exécutions.</p>
</section>

<style>
	.performance { display: grid; gap: 1rem; min-width: 0; }
	.performance header { display: grid; gap: 0.35rem; }
	.performance h2, .performance h3, .performance p { margin: 0; }
	.performance h2 { font-size: 1.15rem; }
	.performance h3 { font-size: 0.95rem; }
	.champs { display: flex; flex-wrap: wrap; gap: 0.8rem; align-items: end; }
	.champs label { display: grid; gap: 0.3rem; }
	.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; }
	.note { color: var(--discret); font-size: 0.84rem; line-height: 1.5; }
	.suivi { font-variant-numeric: tabular-nums; }
	.series { display: grid; gap: 1rem; padding: 0; list-style: none; }
	.series article { display: grid; gap: 0.7rem; padding: 1rem; background: var(--fond); }
	.serie-tete { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.6rem; }
	table { width: 100%; max-width: 32rem; border-collapse: collapse; font-size: 0.88rem; }
	th, td { padding: 0.4rem 0.6rem; text-align: left; border-bottom: 1px solid var(--surface-2); }
	td { font-family: var(--police-code); }
	thead th { font: 600 0.7rem var(--police-code); text-transform: uppercase; letter-spacing: 0.08em; color: var(--neutre); }
	.total th, .total td { font-weight: 700; }
	.env { overflow-wrap: anywhere; }
	@media (prefers-reduced-motion: reduce) {
		.performance :global(*), .performance :global(*::before), .performance :global(*::after) {
			scroll-behavior: auto !important;
			animation-duration: 0.01ms !important;
			transition-duration: 0.01ms !important;
		}
	}
</style>
