<script lang="ts">
	import { diffMots, diffUnifie, patchSecours } from '@brainscan/moteur/rappel/index.ts';
	import type { Incident, PatchDocument, PropositionCorrection } from '@brainscan/moteur/rappel/index.ts';
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { demanderCorrectif, type ReponseCorrectif } from './client.ts';
	import InspecteurConfidentialite from './InspecteurConfidentialite.svelte';
	import ModeIA from './ModeIA.svelte';

	let { incident, donnees, section: sectionId, corpus = null, vue = null, avance = false, approuvee = false, onapprouver }: {
		incident: Incident;
		donnees: Pick<DonneesCerveau, 'faits' | 'sections'>;
		section: string;
		/** Published brain id (`nordia` | `gitlab`); forwarded as `?corpus=`. */
		corpus?: string | null;
		vue?: string | null;
		avance?: boolean;
		/** The correction of this page is already approved in the session. */
		approuvee?: boolean;
		/** Approves the correction; absent when it cannot be approved here (closed incident, unconfirmed AI choice). Never writes to the source document. */
		onapprouver?: (patch: PatchDocument, mode: PropositionCorrection['mode']) => void;
	} = $props();

	const section = $derived(donnees.sections.find((s) => s.id === sectionId));
	const fait = $derived(donnees.faits.find((f) => f.id === incident.fait));
	const local = $derived(section && fait ? patchSecours(section, incident.resolution, fait) : { refus: 'Page ou fait introuvable dans ce corpus.' });
	let reponse = $state.raw<ReponseCorrectif | null>(null);
	let enCours = $state(false);
	let echec = $state<string | null>(null);
	let injection = $state('');
	$effect(() => {
		void incident.id;
		void sectionId;
		reponse = null;
		echec = null;
	});

	const patch = $derived(reponse ? reponse.valeur : 'patch' in local ? local.patch : null);
	const segments = $derived(patch ? diffMots(patch.original, patch.propose) : []);

	async function proposer(sortieInjectee?: unknown) {
		enCours = true;
		echec = null;
		try {
			if (!section || !('patch' in local)) throw new Error('refus' in local ? local.refus : 'Page introuvable.');
			reponse = await demanderCorrectif(incident, sectionId, {
				corpus, vue,
				source: { commit: section.commit, original: local.patch.original },
				...(sortieInjectee === undefined ? {} : { sortieInjectee })
			});
		} catch (e) {
			echec = (e as Error).message;
		} finally {
			enCours = false;
		}
	}
	function exporter(p: PatchDocument) {
		if (!section) return;
		const url = URL.createObjectURL(new Blob([`${diffUnifie(p, section)}\n`], { type: 'text/x-diff' }));
		const lien = Object.assign(document.createElement('a'), { href: url, download: `correctif-${section.id}.diff` });
		lien.click();
		URL.revokeObjectURL(url);
	}
</script>

<article class="correctif" aria-busy={enCours} data-testid="correctif-document">
	<header>
		<div>
			<h3>Correction de document</h3>
			{#if section}<p class="source">{section.page} · {section.titre} <code>@ {section.commit}</code></p>{/if}
		</div>
		<ModeIA mode={reponse?.mode ?? 'secours'} fournisseur={reponse?.fournisseur} cache={reponse?.cache} />
	</header>
	<p class="decision">
		Décision : <strong>{incident.resolution.valeur} {fait?.unite}</strong>
		({incident.resolution.nature === 'changement' ? `changement au ${incident.resolution.effetLe}` : 'correction'}, version {incident.resolution.version})
	</p>

	{#if 'refus' in local}
		<p class="repli" role="status">{local.refus}</p>
	{:else if patch}
		{#if reponse?.erreur}
			<p class="repli">{reponse.tentative === 'aucune' ? 'IA non utilisée' : 'Proposition refusée'} : {reponse.erreur.message}</p>
		{/if}
		<p class="diff" aria-label="Différences entre le passage actuel et la proposition">
			{#each segments as s, i (i)}
				{#if s.genre === 'retire'}<del>{s.texte}</del>{:else if s.genre === 'ajoute'}<ins>{s.texte}</ins>{:else}<span>{s.texte}</span>{/if}
			{/each}
		</p>
		<p class="valide">Vérifié par le code : seul l’échange de valeur change, nombres et conditions voisins intacts.</p>
		<details>
			<summary>Diff unifié</summary>
			{#if section}<pre>{diffUnifie(patch, section)}</pre>{/if}
		</details>
		<footer>
			{#if approuvee}
				<p class="approuve" role="status">Approuvé — la page source n’est pas modifiée.</p>
				<button class="primaire" onclick={() => exporter(patch)}>Exporter le correctif (.diff)</button>
			{:else}
				{#if onapprouver}<button class="primaire" onclick={() => onapprouver(patch, reponse?.mode ?? 'secours')}>Approuver la proposition</button>{/if}
				<button class="discret" disabled={enCours} onclick={() => proposer()}>{enCours ? 'Proposition en cours…' : 'Proposer avec l’IA'}</button>
			{/if}
		</footer>
	{/if}
	{#if echec}<p class="repli" role="alert">{echec}</p>{/if}

	{#if avance && !('refus' in local)}
		<details class="avance">
			<summary>Mode avancé · injecter une sortie de modèle</summary>
			<label>Sortie JSON, par exemple {'{"propose": "…"}'}
				<textarea bind:value={injection} rows="4" spellcheck="false"></textarea>
			</label>
			<button disabled={enCours || !injection.trim()} onclick={() => {
				try { void proposer(JSON.parse(injection)); } catch { echec = 'La sortie injectée doit être du JSON.'; }
			}}>Valider cette sortie</button>
			{#if reponse?.brouillonRejete}<pre>{reponse.brouillonRejete}</pre>{/if}
		</details>
		{#if reponse}<InspecteurConfidentialite requete={reponse.requete} fournisseur={reponse.fournisseur} />{/if}
	{/if}
</article>

<style>
	.correctif { display: grid; gap: 0.75rem; padding: 1.25rem; border-radius: var(--rayon); background: var(--surface); color: var(--encre); }
	header { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: 0.5rem; }
	h3 { margin: 0; font: 600 1.05rem var(--police-titre); }
	p { margin: 0; line-height: 1.55; }
	.source, .valide { color: var(--neutre); font-size: 0.85rem; }
	.decision { font-size: 0.9rem; }
	.diff { padding: 0.9rem; border-radius: calc(var(--rayon) / 2); background: var(--fond); font-size: 1rem; }
	del { color: var(--conflit); text-decoration-thickness: 2px; background: color-mix(in oklch, var(--conflit) 14%, transparent); }
	ins { color: var(--accord); text-decoration: none; font-weight: 600; background: color-mix(in oklch, var(--accord) 14%, transparent); }
	.repli { padding: 0.5rem 0.75rem; border-left: 3px solid var(--reparer); color: var(--reparer); font-size: 0.85rem; }
	.approuve { color: var(--accord); font-weight: 600; }
	footer { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
	button { font: inherit; cursor: pointer; }
	.primaire { padding: 0.55rem 1rem; border: 0; border-radius: 999px; background: var(--accord); color: var(--fond); font-weight: 600; }
	.discret { padding: 0.55rem 1rem; border: 1px solid var(--surface-2); border-radius: 999px; background: transparent; color: var(--encre); }
	.discret:disabled { opacity: 0.6; cursor: progress; }
	summary { color: var(--neutre); cursor: pointer; font-size: 0.85rem; }
	.avance { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px dashed var(--reparer); border-radius: calc(var(--rayon) / 2); }
	.avance summary { color: var(--reparer); }
	label { display: grid; gap: 0.3rem; font-size: 0.85rem; }
	textarea, pre { padding: 0.6rem; border: 1px solid var(--surface-2); border-radius: calc(var(--rayon) / 2); background: var(--fond); color: var(--encre); font: 0.75rem/1.5 var(--police-code); }
	pre { margin: 0.4rem 0 0; overflow: auto; white-space: pre; }
</style>
