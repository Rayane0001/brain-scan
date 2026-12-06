<script lang="ts">
	import { page } from '$app/state';
	import { contexteRapport, rapportDeterministe } from '@brainscan/moteur/rappel/index.ts';
	import type { Incident, RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import { jour } from '#lib/assistant/reparation.ts';
	import { lien } from '#lib/rappel/centre/bandeau.svelte.ts';
	import { pluriel } from '#lib/rappel/centre/libelles.ts';
	import { l, t } from '#lib/traduire.ts';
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
</script>

<div class="reparer" aria-labelledby="titre-reparer" {@attach visible('start')}>
	<h3 class="etiquette" id="titre-reparer">{t('Réparer', 'Repair')} · {faites} / {corrections.length}</h3>
	<p class="incident"><strong>{fait?.sujet ?? incident.fait}</strong></p>
	<p class="valeurs">
		{#if originales.length}<del>{originales.join(' / ')} {fait?.unite}</del><span aria-label={t('remplacé par', 'replaced by')}> → </span>{/if}
		<strong>{incident.resolution.valeur} {fait?.unite}</strong>
	</p>
	{#if session.panne}<p role="alert">{t('IA en panne :', 'AI unavailable:')} {session.panne}</p>{/if}
	<p data-testid="bilan-rappel">{pluriel(documents, 'page')} {t('à corriger', 'to correct')} · {t(`${pluriel(personnes.length, 'personne')} à prévenir`, `${pluriel(personnes.length, 'person', 'people')} to notify`)}</p>
	{#if incertain}<p class="trace">{t(`${pluriel(incertain, 'reçu')} à vérifier dans Impact.`, `${pluriel(incertain, 'receipt')} to check in Impact.`)}</p>{/if}
	<div class="actions">
		{#if incident.statut === 'ouvert' && !session.aConfirmer(incident.fait) && aApprouver}
			<button onclick={() => session.toutApprouver(incident.fait)}>{t('Tout approuver', 'Approve all')}</button>
		{:else if incident.statut === 'ouvert' && aEnvoyer}
			<button onclick={() => session.envoyerTout(incident.fait)}>{t('Envoyer les approuvées (simulé)', 'Send the approved ones (simulated)')}</button>
		{:else if incident.statut === 'ouvert' && enAttente}
			<button onclick={() => { if (detailsCorrections) detailsCorrections.open = true; detailsCorrections?.querySelector('summary')?.focus(); }}>{t('Examiner les corrections', 'Review the corrections')}</button>
		{:else if peutClore}
			<button onclick={() => session.clore(incident.id)}>{t('Clore le rappel', 'Close the recall')}</button>
		{:else if incident.statut === 'clos'}
			<strong class="clos" role="status">{t('Rappel clos', 'Recall closed')}</strong>
		{:else}
			<button onclick={verifier}>{t('Vérifier l’assistant', 'Check the assistant')}</button>
		{/if}
		<a class="bouton discret" href={lien('/scan/rappel/incidents', page.url, { incident: incident.id })}>{t('Ouvrir l’incident dans Rappel', 'Open the incident in Rappel')}</a>
	</div>
	<details bind:this={detailsCorrections} open>
		<summary>Corrections</summary>
		{#if pages.length}
			<h4 class="pages">{pages.every((c) => c.etat === 'approuvee') ? t('Pages corrigées', 'Pages corrected') : t('Pages à corriger', 'Pages to correct')}</h4>
			<ul class="cibles">
				{#each pages as correction (correction.id)}
					{#if correction.cible.type === 'page'}
						{@const cible = correction.cible}
						{@const page = incident.impact.pages.find((p) => p.section === cible.section)}
						{@const section = session.donnees.sections.find((s) => s.id === cible.section)}
						<li>
							{#if section}
								<a href={l(section.url)} target="_blank" rel="noreferrer">{section.page} · {section.titre}</a>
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
			<h4 class="personnes">{personnes.every((c) => c.etat === 'envoyee_simulee') ? t('Personnes prévenues', 'People notified') : t('Personnes à prévenir', 'People to notify')}</h4>
			<ul class="cibles">
				{#each personnes as correction (correction.id)}
					{#if correction.cible.type === 'personne'}
						{@const cible = correction.cible}
						{@const premier = recusParId.get(cible.recus[0])}
						<li data-testid="correction-destinataire">
							<strong>{cible.destinataire}</strong> · {pluriel(cible.recus.length, t('reçu', 'receipt'))}
							{#if premier}<p class="trace">{t('A reçu', 'Received')} <del>{premier.valeur_donnee} {fait?.unite}</del> · {quand(premier.date)} · {premier.via}</p>{/if}
							{#if recusEnRevue.has(cible.destinataire)}
								<ul aria-label={t('Reçus en revue', 'Receipts under review')}>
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

		{#if !corrections.length}<p>{t('Aucune correction à préparer.', 'No correction to prepare.')}</p>{/if}
	</details>
	<details>
		<summary>Impact</summary>
		<dl class="classes" aria-label={t('Classement des reçus', 'Receipts by class')}>
			{#each CLASSEMENTS as classement (classement)}
				<div><dt>{LIBELLES[classement].court}</dt><dd>{incident.impact.compteurs[classement]}</dd></div>
			{/each}
			{#if incident.impact.compteurs.doublons}
				<div><dt>{t('Doublons', 'Duplicates')}</dt><dd>{incident.impact.compteurs.doublons}</dd></div>
			{/if}
		</dl>
		{#if incident.impact.recus.length}
			<ul class="cibles" aria-label={t('Historique des reçus', 'Receipt history')}>
				{#each incident.impact.recus as { recu, classement, preuve } (recu.id)}
					<li><strong>{LIBELLES[classement].court}</strong> · {recu.destinataire} · {quand(recu.date)} · {recu.via}<div>{preuve}</div></li>
				{/each}
			</ul>
		{/if}
		{#if recusApresDecision.length}
			<h4>{t('Reçus de la session après la décision', 'Receipts of the session after the decision')}</h4>
			<ul class="cibles">
				{#each recusApresDecision as recu (recu.id)}
					<li>{recu.valeur_donnee} {fait?.unite} · {recu.id} · {recu.commit}</li>
				{/each}
			</ul>
		{/if}
	</details>
	<details>
		<summary>{t('Analyse intelligente', 'Smart analysis')}</summary>
		<p class="trace">{t('Modèle déterministe', 'Deterministic model')}</p>
		<p>{rapport.resume}</p>
		<p>{rapport.explication}</p>
		{#each rapport.hypotheses as hypothese}
			<p>{hypothese.texte} {hypothese.verification}</p>
		{/each}
	</details>
	<details bind:this={detailsVerification} class={{ controle: session.resultatsVerification.length }}>
		<summary>{t('Vérification et rapport', 'Check and report')}{session.resultatsVerification.length ? ` · ${session.resultatsVerification.filter((r) => r.ok).length} / ${session.resultatsVerification.length} ${t('réussies', 'passed')}` : ''}</summary>
		<p>{t('Les corrections de documents restent à reporter dans les sources. Les notifications sont simulées.', 'Document corrections still have to be carried over to the sources. Notifications are simulated.')}</p>
		{#if session.resultatsVerification.length}
			<ul class="verification" aria-label={t('Résultats de vérification', 'Check results')} aria-live="polite">
				{#each session.resultatsVerification as resultat (resultat.nom)}
					<li data-ok={resultat.ok}>
						<strong>{resultat.ok ? t('Réussi', 'Passed') : t('Écart', 'Mismatch')} · {session.faits.find((f) => f.id === resultat.nom)?.sujet ?? resultat.nom}</strong>
						<div>{t('Attendu :', 'Expected:')} {resultat.attendu}</div>
						<div>{t('Obtenu :', 'Got:')} {resultat.obtenu}</div>
						{#if !resultat.ok}<div>{resultat.explication}</div>{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if incident.statut === 'ouvert' && !peutClore}
			<button class="discret" disabled={enAttente} onclick={() => session.clore(incident.id)}>{t('Clore le rappel', 'Close the recall')}</button>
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
