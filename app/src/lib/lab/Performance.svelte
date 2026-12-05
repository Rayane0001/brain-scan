<script lang="ts">
	import { analyserImpact, indexerRecus } from '@brainscan/moteur/rappel/index.ts';
	import { genererSynthese } from '@brainscan/moteur/rappel/synthese.ts';
	import Confirmer from '#lib/rappel/centre/kit/Confirmer.svelte';
	import Etat from '#lib/rappel/centre/kit/Etat.svelte';
	import Progression from '#lib/rappel/centre/kit/Progression.svelte';
	import type { Lab } from './lab.svelte.ts';
	import { mediane, p95 } from './mesures.ts';

	// Measured in this browser, on this device. Each phase runs between yields so the page stays responsive.
	let { lab }: { lab: Lab } = $props();
	type Phase = 'generation' | 'index' | 'impact' | 'total';
	type Serie = { taille: number; graine: number; runs: Record<Phase, number[]>; affectes: number; uniques: number; memoire: number | null; quand: string };
	const PHASES: [Phase, string][] = [['generation', 'Génération'], ['index', 'Index'], ['impact', 'Impact'], ['total', 'Total']];

	let taille = $state(1000);
	let essais = $state(5);
	let fait = $state(0);
	let enCours = $state(false);
	let arret = false;
	let confirmer = $state(false);
	let erreur = $state<string | null>(null);
	let series = $state.raw<Serie[]>([]);

	const pause = () => new Promise((r) => setTimeout(r, 0));
	const memoire = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;
	let environnement = $state('');
	$effect(() => { environnement = `${navigator.userAgent} · ${navigator.hardwareConcurrency ?? '?'} cœurs logiques`; });

	function demander() {
		if (taille === 100_000) confirmer = true;
		else void mesurer();
	}
	async function mesurer() {
		const scenario = lab.scenario;
		if (!scenario) return void (erreur = 'Construisez d’abord un scénario valide dans le Studio.');
		erreur = null; enCours = true; arret = false; fait = 0;
		const runs: Serie['runs'] = { generation: [], index: [], impact: [], total: [] };
		const melange = $state.snapshot(lab.melange);
		let affectes = 0, uniques = 0;
		try {
			for (let i = 0; i < essais && !arret; i++) {
				await pause();
				const t0 = performance.now();
				const s = genererSynthese(scenario.donnees, scenario.resolution, { graine: lab.graine, taille, melange });
				const t1 = performance.now();
				await pause();
				const t2 = performance.now();
				const index = indexerRecus(s.recus);
				const t3 = performance.now();
				await pause();
				const t4 = performance.now();
				const impact = analyserImpact(s.donnees, scenario.resolution, index, new Set());
				const t5 = performance.now();
				runs.generation.push(t1 - t0); runs.index.push(t3 - t2); runs.impact.push(t5 - t4);
				runs.total.push(t1 - t0 + t3 - t2 + t5 - t4);
				affectes = impact.compteurs.errone; uniques = impact.destinataires.length;
				fait = i + 1;
			}
			if (fait) series = [{ taille, graine: lab.graine, runs, affectes, uniques, memoire: memoire(), quand: new Date().toLocaleTimeString('fr-FR') }, ...series];
		} catch (e) {
			erreur = e instanceof Error ? e.message : String(e);
		} finally {
			enCours = false;
		}
	}
	const ms = (n: number) => `${n.toFixed(n < 10 ? 2 : 0)} ms`;
</script>

<div class="champs">
	<label>Taille du jeu
		<select bind:value={taille} disabled={enCours}>
			{#each [100, 1000, 10000, 100000] as n (n)}<option value={n}>{n.toLocaleString('fr-FR')} réponses</option>{/each}
		</select>
	</label>
	<label>Nombre d’exécutions
		<select bind:value={essais} disabled={enCours}>{#each [1, 3, 5, 10, 20] as n (n)}<option value={n}>{n}</option>{/each}</select>
	</label>
	<label>Graine <input type="number" bind:value={lab.graine} disabled={enCours} /></label>
</div>
<div class="actions">
	{#if enCours}
		<button class="discret" onclick={() => (arret = true)}>Arrêter après l’exécution en cours</button>
	{:else}
		<button onclick={demander} data-testid="mesurer">Mesurer</button>
	{/if}
	<span class="discret-texte">Scénario courant du Studio, mélange courant.</span>
</div>
{#if enCours}<div class="suivi" aria-live="polite"><Progression valeur={fait} max={essais} libelle="Exécutions terminées" /></div>{/if}
{#if erreur}<Etat genre="erreur" titre="Mesure impossible"><p>{erreur}</p></Etat>{/if}

<Confirmer bind:ouvert={confirmer} titre="Mesurer 100 000 réponses" action="Lancer la mesure" onconfirmer={() => void mesurer()}>
	<p>Chaque exécution génère, indexe et analyse 100 000 réponses dans ce navigateur. Comptez plusieurs secondes par exécution.</p>
</Confirmer>

{#each series as s, i (s.quand + i)}
	<article class="serie" data-testid="serie">
		<header class="bloc-tete">
			<h3>{s.taille.toLocaleString('fr-FR')} réponses · {s.runs.total.length} exécution{s.runs.total.length > 1 ? 's' : ''}</h3>
			<span class="discret-texte">mesuré à {s.quand}{i === 0 ? '' : ' · mesure antérieure'}</span>
		</header>
		<table>
			<thead><tr><th scope="col">Phase</th><th scope="col">Médiane</th><th scope="col">P95</th></tr></thead>
			<tbody>
				{#each PHASES as [cle, nom] (cle)}
					<tr class:total={cle === 'total'}><th scope="row">{nom}</th><td>{ms(mediane(s.runs[cle]))}</td><td>{ms(p95(s.runs[cle]))}</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="discret-texte">
			{s.affectes.toLocaleString('fr-FR')} réponses à corriger · {s.uniques.toLocaleString('fr-FR')} destinataires uniques · graine {s.graine} ·
			mémoire : {s.memoire === null ? 'non mesurable dans ce navigateur' : `tas JS ≈ ${(s.memoire / 1048576).toFixed(0)} Mo après la série`}
		</p>
	</article>
{/each}

<p class="discret-texte env"><b>Environnement :</b> {environnement}</p>
<p class="discret-texte">Limites : mesures navigateur (performance.now, précision réduite par le navigateur), non comparables à des mesures Node ; P95 au rang le plus proche, peu significatif sous 20 exécutions.</p>

<style>
	.suivi { margin-top: 1rem; max-width: 28rem; }
	.serie { margin-top: 1.2rem; padding: 1rem; background: var(--fond); }
	h3 { margin: 0; font-size: 0.95rem; }
	table { width: 100%; max-width: 32rem; border-collapse: collapse; font-size: 0.88rem; }
	th, td { padding: 0.35rem 0.6rem; text-align: left; border-bottom: 1px solid var(--surface-2); }
	td { font-family: var(--police-code); }
	thead th { font: 600 0.7rem var(--police-code); text-transform: uppercase; letter-spacing: 0.08em; color: var(--neutre); }
	.total th, .total td { font-weight: 700; }
	.env { margin-top: 1.4rem; overflow-wrap: anywhere; }
</style>
