<script lang="ts">
	import { page } from '$app/state';
	import { contexteRapport, rapportDeterministe } from '@brainscan/moteur/rappel/index.ts';
	import type { Incident, RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import { jour } from '#lib/assistant/reparation.ts';
	import { lien } from '#lib/rappel/centre/bandeau.svelte.ts';
	import { pluriel } from '#lib/rappel/centre/libelles.ts';
	import { CLASSEMENTS, LIBELLES } from '#lib/rappel/exploration/source.ts';
	import type { Session } from './session.svelte.ts';
	import { visible } from './visible.ts';
	import CorrectionRappel from '../rappel/CorrectionRappel.svelte';

	let { incident, session }: { incident: Incident; session: Session; corpus?: string; laboAutorise?: boolean } = $props();
	const fait = $derived(session.faitChoisi);
	const originales = $derived(incident.resolution.valeurPrecedente
		? [incident.resolution.valeurPrecedente]
		: [...new Set(incident.impact.pages.map((p) => p.valeur))]);
	const incertain = $derived(incident.impact.compteurs.incertain + incident.impact.compteurs.invalide);
	const documents = $derived(new Set(incident.impact.pages.map((p) => p.page)).size);
	const recusApresDecision = $derived.by(() => {
		const ids = new Set(incident.impact.recus.map(({ recu }) => recu.id));
		return session.recus.filter((r) => r.fait === incident.fait && r.origine === 'session' && !ids.has(r.id));
	});
	const compte = (n: number, nom: string, qualificatif: string) => `${n} ${nom}${n > 1 ? 's' : ''} ${qualificatif}${n > 1 ? 's' : ''}`;
	const rapport = $derived(rapportDeterministe(contexteRapport(incident, session.donnees)));
	let detailsCorrections = $state<HTMLDetailsElement>();
	let detailsVerification = $state<HTMLDetailsElement>();
	const verifier = () => {
		session.verifier();
		if (detailsVerification) detailsVerification.open = true;
	};
	// A receipt's date as the rest of the panel writes it; one that is missing or malformed is said, not guessed.
	const quand = (date: unknown) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date) ? jour(date.slice(0, 10)) : 'date inconnue';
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
	const recusParId = $derived(new Map(incident.impact.recus.map(({ recu }) => [recu.id, recu])));
	const personnes = $derived(corrections.filter((c) => c.cible.type === 'personne'));
	const aApprouver = $derived(!corrections.some((c) => c.etat === 'a_rediger') &&
		corrections.some((c) => c.etat === 'proposee' && c.proposition));
	const aEnvoyer = $derived(personnes.some((c) => c.etat === 'approuvee'));
	const enAttente = $derived(corrections.some((c) =>
		['a_rediger', 'proposee', 'revue_manuelle'].includes(c.etat) || (c.cible.type === 'personne' && c.etat === 'approuvee')
	));
	const faites = $derived(corrections.filter((c) =>
		(c.cible.type === 'page' && c.etat === 'approuvee') || c.etat === 'envoyee_simulee' || c.etat === 'rejetee').length);
	const peutClore = $derived(incident.statut === 'ouvert' && !enAttente &&
		session.resultatsVerification.length > 0 && session.resultatsVerification.every((r) => r.ok));
	const recusAffectes = $derived(incident.impact.compteurs.errone + incident.impact.compteurs.incertain + incident.impact.compteurs.invalide);
</script>

<div class="reparer" aria-labelledby="titre-reparer" {@attach visible('start')}>
	<h3 class="etiquette" id="titre-reparer">Réparer · {faites} / {corrections.length}</h3>
	<p class="incident"><strong>{fait?.sujet ?? incident.fait}</strong></p>
	<p class="valeurs">
		{#if originales.length}<del>{originales.join(' / ')} {fait?.unite}</del><span aria-label="remplacé par"> → </span>{/if}
		<strong>{incident.resolution.valeur} {fait?.unite}</strong>
	</p>
	{#if session.panne}<p role="alert">IA en panne : {session.panne}</p>{/if}
	<p data-testid="bilan-rappel">{compte(documents, 'document', 'affecté')} · {compte(recusAffectes, 'reçu', 'affecté')} · {compte(personnes.length, 'destinataire', 'unique')}</p>
	{#if !incident.impact.recus.length}<p class="trace">Aucun reçu enregistré pour cette décision.</p>{/if}
	{#if incertain}<p class="trace">{incertain} {incertain === 1 ? 'reçu' : 'reçus'} à vérifier dans Impact.</p>{/if}
	<div class="actions">
		<a class="bouton discret" href={lien('/scan/rappel/incidents', page.url, { incident: incident.id })}>Ouvrir l’incident dans Rappel</a>
		{#if incident.statut === 'ouvert' && !session.aConfirmer(incident.fait) && aApprouver}
			<button onclick={() => session.toutApprouver(incident.fait)}>Tout approuver</button>
		{:else if incident.statut === 'ouvert' && aEnvoyer}
			<button onclick={() => session.envoyerTout(incident.fait)}>Envoyer les approuvées (simulé)</button>
		{:else if incident.statut === 'ouvert' && enAttente}
			<button onclick={() => { if (detailsCorrections) detailsCorrections.open = true; detailsCorrections?.querySelector('summary')?.focus(); }}>Examiner les corrections</button>
		{:else if peutClore}
			<button onclick={() => session.clore(incident.id)}>Clore le rappel</button>
		{:else if incident.statut === 'clos'}
			<strong class="clos" role="status">Rappel clos</strong>
		{:else}
			<button onclick={verifier}>Vérifier l’assistant</button>
		{/if}
	</div>
	<details bind:this={detailsCorrections} open>
		<summary>Corrections</summary>
		{#if pages.length}
			<h4>{pages.every((c) => c.etat === 'approuvee') ? 'Pages corrigées' : 'Pages qui disent encore autre chose'}</h4>
			<ul class="cibles">
				{#each pages as correction (correction.id)}
					{#if correction.cible.type === 'page'}
						{@const cible = correction.cible}
						{@const page = incident.impact.pages.find((p) => p.section === cible.section)}
						{@const section = session.donnees.sections.find((s) => s.id === cible.section)}
						<li>
							{#if section}
								<a href={section.url} target="_blank" rel="noreferrer">{section.page} · {section.titre}</a>
								{#if page}<p class="trace"><del>{page.citation}</del></p>{/if}
							{:else}
								<strong>{page?.page ?? cible.section}</strong>
							{/if}
							<CorrectionRappel {session} {correction} />
						</li>
					{/if}
				{/each}
			</ul>
		{/if}

		{#if personnes.length}
			<h4>Personnes qui ont reçu une autre valeur</h4>
			<ul class="cibles">
				{#each personnes as correction (correction.id)}
					{#if correction.cible.type === 'personne'}
						{@const cible = correction.cible}
						{@const premier = recusParId.get(cible.recus[0])}
						<li data-testid="correction-destinataire">
							<strong>{cible.destinataire}</strong> · {pluriel(cible.recus.length, 'reçu')}
							{#if premier}<p class="trace">A reçu <del>{premier.valeur_donnee} {fait?.unite}</del> · {quand(premier.date)} · {premier.via}</p>{/if}
							{#if recusEnRevue.has(cible.destinataire)}
								<ul aria-label="Reçus en revue">
									{#each recusEnRevue.get(cible.destinataire) ?? [] as { recu, classement, preuve } (recu.id)}
										<li><strong>{LIBELLES[classement].court}</strong> · {recu.id} · {preuve}</li>
									{/each}
								</ul>
							{/if}
							<CorrectionRappel {session} {correction} />
						</li>
					{/if}
				{/each}
			</ul>
		{/if}

		{#if !corrections.length}<p>Aucune correction à préparer.</p>{/if}
	</details>
	<details>
		<summary>Impact</summary>
		<dl class="classes" aria-label="Classement des reçus">
			{#each CLASSEMENTS as classement (classement)}
				<div><dt>{LIBELLES[classement].court}</dt><dd>{incident.impact.compteurs[classement]}</dd></div>
			{/each}
			{#if incident.impact.compteurs.doublons}
				<div><dt>Doublons</dt><dd>{incident.impact.compteurs.doublons}</dd></div>
			{/if}
		</dl>
		{#if incident.impact.recus.length}
			<ul class="cibles" aria-label="Historique des reçus">
				{#each incident.impact.recus as { recu, classement, preuve } (recu.id)}
					<li><strong>{LIBELLES[classement].court}</strong> · {recu.destinataire} · {quand(recu.date)} · {recu.via}<div>{preuve}</div></li>
				{/each}
			</ul>
		{/if}
		{#if recusApresDecision.length}
			<h4>Reçus de la session après la décision</h4>
			<ul class="cibles">
				{#each recusApresDecision as recu (recu.id)}
					<li>{recu.valeur_donnee} {fait?.unite} · {recu.id} · {recu.commit}</li>
				{/each}
			</ul>
		{/if}
	</details>
	<details>
		<summary>Analyse intelligente</summary>
		<p class="trace">Modèle déterministe</p>
		<p>{rapport.resume}</p>
		<p>{rapport.explication}</p>
		{#each rapport.hypotheses as hypothese}
			<p>{hypothese.texte} {hypothese.verification}</p>
		{/each}
	</details>
	<details bind:this={detailsVerification}>
		<summary>Vérification et rapport{session.resultatsVerification.length ? ` · ${session.resultatsVerification.filter((r) => r.ok).length} / ${session.resultatsVerification.length} réussies` : ''}</summary>
		<p>Les corrections de documents restent à reporter dans les sources. Les notifications sont simulées.</p>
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

		{#if incident.statut === 'ouvert' && !peutClore}
			<button class="discret" disabled={enAttente} onclick={() => session.clore(incident.id)}>Clore le rappel</button>
		{/if}
	</details>
</div>

<style>
	.reparer { border-top: 4px solid var(--reparer); margin-top: 1.1rem; padding-top: .9rem; scroll-margin-top: 4.9rem; }
	.etiquette { color: var(--reparer); }
	h3, h4 { margin: .8rem 0 .4rem; }
	.classes, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .65rem; }
	.classes { font-size: .88rem; }
	.classes div { display: flex; gap: .3rem; padding: .2rem .4rem; background: var(--surface-2); }
	dd { margin: 0; font-weight: 700; }
	.cibles, .verification { padding: 0; list-style: none; }
	.cibles > li, .verification > li { padding: .45rem .6rem; margin-bottom: .35rem; background: var(--surface-2); overflow-wrap: anywhere; }
	.verification li[data-ok='false'] { border-left: .2rem solid var(--conflit); }
	.incident, .valeurs { margin: .35rem 0; }
	.valeurs del { color: var(--discret); }
	.valeurs strong, .clos { color: var(--accord); }
	.reparer { background: var(--fond); padding: .9rem; }
	details { border-top: 1px solid var(--surface-2); padding-top: .5rem; }
	details { margin: .75rem 0; }
	summary { cursor: pointer; }
</style>
