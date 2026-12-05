<script lang="ts">
	import type { Classement, Incident, RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import type { Session } from '../panneau/session.svelte';
	import CorrectionRappel from './CorrectionRappel.svelte';

	let { incident, session }: { incident: Incident; session: Session } = $props();
	const classes: Record<Classement, string> = {
		errone: 'Erroné', perime: 'Correct à l’époque', exception: 'Exception', incertain: 'À vérifier',
		juste: 'Juste', deja_corrige: 'Déjà corrigé', invalide: 'Invalide'
	};
	const corrections = $derived(Object.values(incident.corrections));
	const recusEnRevue = $derived.by(() => {
		const groupes = new Map<string, RecuClasse[]>();
		for (const entree of incident.impact.recus) {
			if (entree.classement !== 'incertain' && entree.classement !== 'invalide') continue;
			const destinataire = entree.recu.destinataire;
			const groupe = groupes.get(destinataire);
			if (groupe) groupe.push(entree);
			else groupes.set(destinataire, [entree]);
		}
		return groupes;
	});
	const pages = $derived(corrections.filter((c) => c.cible.type === 'page'));
	const personnes = $derived(corrections.filter((c) => c.cible.type === 'personne'));
	const aApprouver = $derived(!corrections.some((c) => c.etat === 'a_rediger') &&
		corrections.some((c) => c.etat === 'proposee' && c.proposition));
	const aEnvoyer = $derived(personnes.some((c) => c.etat === 'approuvee'));
	const enAttente = $derived(corrections.some((c) =>
		['a_rediger', 'proposee', 'revue_manuelle'].includes(c.etat) || (c.cible.type === 'personne' && c.etat === 'approuvee')
	));
	const recusAffectes = $derived(incident.impact.compteurs.errone + incident.impact.compteurs.incertain + incident.impact.compteurs.invalide);
</script>

<section aria-labelledby="titre-reparer">
	<h3 id="titre-reparer">Réparer</h3>
	<p data-testid="bilan-rappel">{recusAffectes} reçu(s) affecté(s) · {personnes.length} destinataire(s) unique(s)</p>
	<dl class="classes" aria-label="Classement des reçus">
		{#each Object.entries(classes) as [cle, libelle] (cle)}
			<div><dt>{libelle}</dt><dd>{incident.impact.compteurs[cle as Classement]}</dd></div>
		{/each}
		{#if incident.impact.compteurs.doublons}
			<div><dt>Doublons</dt><dd>{incident.impact.compteurs.doublons}</dd></div>
		{/if}
	</dl>
	<div class="actions">
		{#if incident.statut === 'ouvert'}
			<button disabled={!aApprouver} onclick={() => session.approuverTout(incident)}>Tout approuver</button>
			<button disabled={!aEnvoyer} onclick={() => session.envoyerTout(incident)}>Envoyer les approuvées (simulé)</button>
			<button disabled={enAttente} onclick={() => session.clore(incident.id)}>Clore le rappel</button>
		{:else}
			<span>Rappel clos</span>
		{/if}
		<button onclick={() => session.verifier()}>Vérifier l’assistant</button>
	</div>

	{#if session.resultatsVerification.length}
		<ul class="verification" aria-label="Résultats de vérification" aria-live="polite">
			{#each session.resultatsVerification as resultat (resultat.nom)}
				<li data-ok={resultat.ok}>
					<strong>{resultat.ok ? 'Réussi' : 'Écart'} · {session.faits.find((f) => f.id === resultat.nom)?.sujet ?? resultat.nom}</strong>
					<div>Attendu : {resultat.attendu}</div>
					<div>Obtenu : {resultat.obtenu}</div>
					{#if !resultat.ok}<div>{resultat.explication}</div>{/if}
				</li>
			{/each}
		</ul>
	{/if}

	{#if pages.length}
		<h4>Pages à corriger</h4>
		<ul class="cibles">
			{#each pages as correction (correction.id)}
				{#if correction.cible.type === 'page'}
					{@const cible = correction.cible}
					{@const page = incident.impact.pages.find((p) => p.section === cible.section)}
					<li>
						<strong>{page?.page ?? cible.section}</strong>
						<CorrectionRappel {session} {correction} />
					</li>
				{/if}
			{/each}
		</ul>
	{/if}

	{#if personnes.length}
		<h4>Destinataires</h4>
		<ul class="cibles">
			{#each personnes as correction (correction.id)}
				{#if correction.cible.type === 'personne'}
					{@const cible = correction.cible}
					<li data-testid="correction-destinataire">
						<strong>{cible.destinataire}</strong> · {cible.recus.length} reçu(s)
						{#if recusEnRevue.has(cible.destinataire)}
							<ul aria-label="Reçus en revue">
								{#each recusEnRevue.get(cible.destinataire) ?? [] as { recu, classement, preuve } (recu.id)}
									<li><strong>{classes[classement]}</strong> · {recu.id} · {preuve}</li>
								{/each}
							</ul>
						{/if}
						<CorrectionRappel {session} {correction} />
					</li>
				{/if}
			{/each}
		</ul>
	{/if}

	{#if incident.impact.recus.length}
		<details>
			<summary>Historique des reçus</summary>
			<ul class="cibles">
				{#each incident.impact.recus as { recu, classement, preuve } (recu.id)}
					<li>
						<strong>{classes[classement]}</strong> · {recu.destinataire} · {recu.date} · {recu.via}
						<div>{preuve}</div>
					</li>
				{/each}
			</ul>
		</details>
	{/if}
</section>

<style>
	section { border-top: 1px solid var(--orange); margin-top: .8rem; }
	h3, h4 { margin: .8rem 0 .4rem; }
	.classes, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .65rem; }
	.classes { font-size: .88rem; }
	.classes div { display: flex; gap: .3rem; padding: .2rem .4rem; background: var(--surface-2); }
	dd { margin: 0; font-weight: 700; }
	.cibles, .verification { padding: 0; list-style: none; }
	.cibles > li, .verification > li { padding: .45rem .6rem; margin-bottom: .35rem; background: var(--surface-2); overflow-wrap: anywhere; }
	.verification li[data-ok='false'] { border-left: .2rem solid var(--rouge); }
	details { margin: .75rem 0; }
	summary { cursor: pointer; }
</style>
