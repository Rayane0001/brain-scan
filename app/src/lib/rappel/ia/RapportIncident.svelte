<script lang="ts">
	import { contexteRapport, rapportDeterministe } from '@brainscan/moteur/rappel/index.ts';
	import type { Incident, RecuTrace, TypeAction } from '@brainscan/moteur/rappel/index.ts';
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { demanderAnalyse, type ReponseAnalyse } from './client.ts';
	import InspecteurConfidentialite from './InspecteurConfidentialite.svelte';
	import ModeIA from './ModeIA.svelte';

	let { incident, donnees, recus, corpus, vue = null, avance = false, onpreuve }: {
		incident: Incident;
		donnees: Pick<DonneesCerveau, 'faits' | 'sections'> & Partial<Pick<DonneesCerveau, 'liens' | 'noeuds'>>;
		recus: readonly RecuTrace[];
		corpus: string;
		vue?: string | null;
		/** Developer mode: injected outputs, rejected drafts and the privacy inspector. */
		avance?: boolean;
		/** Called with a Preuve ref ('section:…', 'recu:…') so the host can open it. */
		onpreuve?: (ref: string) => void;
	} = $props();

	const ACTIONS: Record<TypeAction, string> = {
		revoir_source: 'Revoir la source', corriger_document: 'Préparer la correction du document',
		corriger_destinataire: 'Préparer les messages', examiner_incertain: 'Examiner un cas incertain',
		verifier_assistant: 'Vérifier l’assistant', revoir_dependance: 'Revoir une dépendance'
	};
	const contexte = $derived(contexteRapport(incident, donnees));
	let reponse = $state.raw<ReponseAnalyse | null>(null);
	let enCours = $state(false);
	let echec = $state<string | null>(null);
	let injection = $state('');
	// A new decision version invalidates whatever was shown for the previous one.
	$effect(() => {
		void incident.id;
		reponse = null;
		echec = null;
	});

	const rapport = $derived(reponse?.valeur ?? rapportDeterministe(contexte));
	const refs = $derived(new Map((reponse?.contexte ?? contexte).refs.map((p) => [p.ref, p.libelle])));
	const noms = $derived([...new Set(recus.filter((r) => r.fait === incident.fait).map((r) => r.destinataire))]);

	async function analyser(sortieInjectee?: unknown) {
		enCours = true;
		echec = null;
		try {
			reponse = await demanderAnalyse(incident, recus, { corpus, vue, ...(sortieInjectee === undefined ? {} : { sortieInjectee }) });
		} catch (e) {
			echec = (e as Error).message;
		} finally {
			enCours = false;
		}
	}
	function injecter() {
		try {
			void analyser(JSON.parse(injection));
		} catch {
			echec = 'La sortie injectée doit être du JSON.';
		}
	}
</script>

{#snippet preuves(liste: string[])}
	<span class="preuves">
		{#each liste as ref (ref)}
			<button class="preuve" title={ref} onclick={() => onpreuve?.(ref)}>{refs.get(ref) ?? ref}</button>
		{/each}
	</span>
{/snippet}

<article class="rapport" aria-busy={enCours} data-testid="rapport-incident">
	<header>
		<h3>Rapport d’incident</h3>
		<ModeIA mode={reponse?.mode ?? 'secours'} fournisseur={reponse?.fournisseur} cache={reponse?.cache} />
	</header>

	{#if reponse?.erreur}
		<p class="repli" data-testid="rapport-repli">
			{reponse.tentative === 'aucune' ? 'IA non utilisée' : reponse.tentative === 'injectee' ? 'Sortie injectée refusée' : 'Proposition de l’IA refusée'} :
			{reponse.erreur.message}
		</p>
	{/if}
	{#if reponse?.sourceEtat === 'aperçu_serveur'}
		<p class="repli" role="note">Aperçu serveur uniquement : l’état de session local reste la référence.</p>
	{:else if reponse?.sourceEtat === 'transmis'}
		<p class="repli" role="note">Explication calculée sur l’instantané transmis ; l’état local reste la référence des actions.</p>
	{/if}
	{#if echec}<p class="repli" role="alert">{echec}</p>{/if}

	<p class="resume">{rapport.resume}</p>
	<p>{rapport.explication}</p>

	{#if rapport.hypotheses.length}
		<h4>Pistes à vérifier</h4>
		<ul class="cartes">
			{#each rapport.hypotheses as h, i (i)}
				<li class="hypothese">
					<span class="etiquette">Hypothèse · non vérifiée</span>
					<p>{h.texte}</p>
					{@render preuves(h.preuves)}
					<dl>
						<dt>Il manque</dt><dd>{h.manquant}</dd>
						<dt>Pour vérifier</dt><dd>{h.verification}</dd>
					</dl>
				</li>
			{/each}
		</ul>
	{/if}

	{#if rapport.plan.length}
		<h4>Plan proposé <span class="note">rien n’est exécuté sans vous</span></h4>
		<ol class="plan">
			{#each rapport.plan as a, i (i)}
				<li><strong>{ACTIONS[a.type]}</strong> {@render preuves([a.cible])}<span class="raison">{a.raison}</span></li>
			{/each}
		</ol>
	{/if}

	{#if rapport.prevention.length}
		<h4>Éviter que cela revienne</h4>
		<ul class="plan">
			{#each rapport.prevention as p, i (i)}<li>{p.texte} {@render preuves(p.preuves)}</li>{/each}
		</ul>
	{/if}

	<footer>
		<button class="primaire" disabled={enCours} onclick={() => analyser()}>
			{enCours ? 'Analyse en cours…' : reponse ? 'Relancer l’analyse IA' : 'Approfondir avec l’IA'}
		</button>
		{#if reponse}<button class="discret" onclick={() => (reponse = null)}>Revenir à la version déterministe</button>{/if}
	</footer>

	{#if avance}
		<details class="avance">
			<summary>Mode avancé · injecter une sortie de modèle</summary>
			<label>Sortie JSON à valider (aucun appel au modèle)
				<textarea bind:value={injection} rows="6" spellcheck="false"></textarea>
			</label>
			<button disabled={enCours || !injection.trim()} onclick={injecter}>Valider cette sortie</button>
			{#if reponse?.brouillonRejete}
				<p class="note">Sortie refusée, jamais affichée comme rapport :</p>
				<pre>{reponse.brouillonRejete}</pre>
			{/if}
		</details>
		{#if reponse}<InspecteurConfidentialite requete={reponse.requete} fournisseur={reponse.fournisseur} nomsSensibles={noms} />{/if}
	{/if}
</article>

<style>
	.rapport { display: grid; gap: 0.75rem; padding: 1.25rem; border-radius: var(--rayon); background: var(--surface); color: var(--encre); }
	header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
	h3 { margin: 0; font: 600 1.05rem var(--police-titre); }
	h4 { margin: 0.5rem 0 0; font: 600 0.85rem var(--police-titre); letter-spacing: 0.02em; }
	p { margin: 0; line-height: 1.55; }
	.resume { font-size: 1.05rem; }
	.repli { padding: 0.5rem 0.75rem; border-left: 3px solid var(--reparer); color: var(--reparer); font-size: 0.85rem; }
	.cartes { display: grid; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
	.hypothese { display: grid; gap: 0.4rem; padding: 0.8rem; border: 1px dashed var(--machine); border-radius: calc(var(--rayon) / 2); }
	.etiquette { justify-self: start; color: var(--machine); font: 600 0.7rem var(--police-code); text-transform: uppercase; letter-spacing: 0.06em; }
	dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.2rem 0.75rem; margin: 0; font-size: 0.85rem; }
	dt { color: var(--neutre); }
	dd { margin: 0; }
	.plan { display: grid; gap: 0.45rem; margin: 0; padding-left: 1.2rem; }
	.raison { display: block; color: var(--neutre); font-size: 0.85rem; }
	.note { color: var(--neutre); font: 400 0.75rem var(--police-texte); }
	.preuves { display: inline-flex; flex-wrap: wrap; gap: 0.3rem; }
	.preuve {
		padding: 0.1em 0.55em; border: 1px solid var(--surface-2); border-radius: 999px; background: var(--fond);
		color: var(--encre); font: 0.72rem var(--police-code); cursor: pointer;
	}
	.preuve:hover { border-color: var(--machine); }
	footer { display: flex; flex-wrap: wrap; gap: 0.5rem; }
	button { font: inherit; cursor: pointer; }
	.primaire { padding: 0.55rem 1rem; border: 0; border-radius: 999px; background: var(--accord); color: var(--fond); font-weight: 600; }
	.primaire:disabled { opacity: 0.6; cursor: progress; }
	.discret { padding: 0.55rem 1rem; border: 1px solid var(--surface-2); border-radius: 999px; background: transparent; color: var(--encre); }
	.avance { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px dashed var(--reparer); border-radius: calc(var(--rayon) / 2); }
	.avance summary { color: var(--reparer); cursor: pointer; font-size: 0.85rem; }
	label { display: grid; gap: 0.3rem; font-size: 0.85rem; }
	textarea, pre { padding: 0.6rem; border: 1px solid var(--surface-2); border-radius: calc(var(--rayon) / 2); background: var(--fond); color: var(--encre); font: 0.75rem/1.5 var(--police-code); }
	pre { margin: 0; max-height: 12rem; overflow: auto; white-space: pre-wrap; word-break: break-word; }
</style>
