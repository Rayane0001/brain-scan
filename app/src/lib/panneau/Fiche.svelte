<script lang="ts">
	import { jour, nommer } from '#lib/assistant/reparation.ts';
	import { phrase } from '#lib/citations.ts';
	import { enConflit, memeValeur } from '@brainscan/moteur/moteur.ts';
	import { l, t } from '#lib/traduire.ts';
	import Marque from './Marque.svelte';
	import Reparer from './Reparer.svelte';
	import Responsable from './Responsable.svelte';
	import type { Session } from './session.svelte.ts';

	// Decide: what each page says about one fact, one column per value, then the repair.
	let { session, corpus, laboAutorise = false }: { session: Session; corpus?: string; laboAutorise?: boolean } = $props();

	const fait = $derived(session.faitChoisi);
	const versions = $derived(
		fait
			? // « 4 » and « quatre » are one value: one column, named as the first page writes it.
				[...new Map(fait.enonces.map((e) => [memeValeur(e.valeur), e.valeur])).entries()].map(([cle, valeur]) => ({
					valeur,
					enonces: fait.enonces.filter((e) => memeValeur(e.valeur) === cle),
					// How many answers an AI already gave with this value: what makes a wrong page costly.
					donnee: session.recus.filter((r) => r.fait === fait.id && memeValeur(r.valeur_donnee) === cle).length,
					// On real documents the bundled answers are invented for the demo: the count must say so, wherever it shows.
					simulee: !session.donnees.fictif && session.recus.filter((r) => r.fait === fait.id && memeValeur(r.valeur_donnee) === cle && r.origine === 'synthetique').length,
					// The latest change among its pages, when their source dates them: the newer page is often the one to keep.
					date: fait.enonces.filter((e) => memeValeur(e.valeur) === cle).map((e) => session.section(e.section).date).filter((d) => d !== undefined).sort().at(-1)
				}))
			: []
	);

	// A choice is confirmed before it applies, like an approval step: the value, what it will cost, an optional reason.
	let choix = $state<{ fait: string; valeur: string } | null>(null);
	let note = $state('');
	// A rule that changed on a date is not an error: Rappel then sorts earlier answers as correct at the time.
	let changement = $state(false);
	let effetLe = $state('');
	let precedente = $state('');
	const enAttente = $derived(fait && choix?.fait === fait.id ? choix.valeur : null);
	const decision = $derived(fait ? session.journal.findLast((d) => 'fait' in d && d.fait === fait.id) : undefined);

	function valider(faitId: string, valeur: string) {
		void session.trancher(faitId, valeur, 'visiteur', note, {
			nature: changement ? 'changement' : 'correction',
			effetLe: changement ? effetLe || null : null,
			valeurPrecedente: changement ? precedente || null : null,
			exceptions: []
		});
		// A refused choice (no date for a rule change) stays open, with its reason on screen.
		if (session.faitChoisi?.verite !== valeur) return;
		choix = null;
		note = '';
		changement = false;
		effetLe = '';
		precedente = '';
	}
</script>

{#if fait}
	{@const conflit = enConflit(fait)}
	{@const etat = session.etats[fait.id]}
	<section id="fiche" aria-labelledby="titre-fait">
		<div class="tete">
			<h2 id="titre-fait">{fait.sujet}</h2>
			<button class="discret fermer" aria-keyshortcuts="Escape" title={t('Fermer (Échap)', 'Close (Esc)')} onclick={() => session.selectionner(null)}>{t('Fermer', 'Close')}</button>
		</div>

		<!-- The state first, in its colour: what this fact needs from a human, before any detail. -->
		<p class={['statut', conflit ? 'conflit' : fait.verite !== null && etat === 'desynchronise' ? 'desynchronise' : 'accorde']}>
			{#if conflit}
				<strong class="conflit"><Marque etat="conflit" /> {t('Valeur à choisir', 'Value to choose')}</strong>
				{fait.enonces.length} pages, {versions.length} {t('valeurs différentes', 'different values')}.
			{:else if fait.verite !== null}
				{#if etat === 'desynchronise'}
					<strong class="desynchronise"><Marque etat="desynchronise" /> {t('À réparer', 'To repair')}</strong>
				{:else}
					<strong class="accorde"><Marque etat="accorde" /> {t('Accordé', 'Settled')}</strong>
				{/if}
				{t('Valeur en vigueur :', 'Value in force:')} <b>{fait.verite} {fait.unite}</b>, {t('choisie par', 'chosen by')} {fait.tranche_par === 'visiteur'
					? t('vous', 'you')
					: fait.tranche_par}{#if decision?.type === 'choix'}
					{' '}{t('le', 'on')} <time datetime={decision.date}>{new Date(decision.date).toLocaleString(t('fr-FR', 'en-GB'), { dateStyle: 'short', timeStyle: 'short' })}</time
					>{/if}.
				{#if decision?.type === 'choix' && decision.note}<q class="note">{decision.note}</q>{/if}
				<button class="discret" onclick={() => session.rouvrir(fait.id)}>{t('Revenir sur ce choix', 'Reconsider this choice')}</button>
			{:else}
				<strong class="accorde"><Marque etat="accorde" /> {t('Accordé', 'Settled')}</strong>
				{fait.enonces.length > 1 ? t(`Les ${fait.enonces.length} pages disent la même chose.`, `The ${fait.enonces.length} pages say the same thing.`) : t('Une seule page en parle.', 'Only one page mentions it.')}
			{/if}
		</p>

		{#if session.aConfirmer(fait.id)}
			<p class="ia" role="status">
				<b>{t('Appliquée par l’IA, à confirmer par un humain.', 'Applied by the AI, to be confirmed by a human.')}</b> {t('Aucune correction ne part avant.', 'No correction goes out before that.')}
				<button onclick={() => session.confirmer(fait.id)}>{t('Confirmer la valeur', 'Confirm the value')}</button>
			</p>
		{/if}
		<Responsable {session} {fait} />
		{#if conflit && enAttente !== null}
			{@const pages = fait.enonces.filter((e) => e.valeur !== enAttente).length}
			{@const reponses = session.recus.filter((r) => r.fait === fait.id && r.valeur_donnee !== enAttente).length}
			<form
				class="confirmer"
				aria-label={t('Confirmer le choix', 'Confirm the choice')}
				onsubmit={(e) => {
					e.preventDefault();
					valider(fait.id, enAttente);
				}}
			>
				<p><b>{t('Retenir', 'Keep')} {enAttente} {fait.unite} {t('comme valeur en vigueur ?', 'as the value in force?')}</b></p>
				<p class="trace">
					{pages} page{pages > 1 ? 's' : ''} {t('à corriger', 'to correct')}{#if reponses}, {reponses} {t(`réponse${reponses > 1 ? 's' : ''} déjà donnée${reponses > 1 ? 's' : ''} à rectifier`, `answer${reponses > 1 ? 's' : ''} already given to put right`)}{/if}. {t('Le choix reste dans le journal et peut être annulé.', 'The choice stays in the log and can be undone.')}
				</p>
				<label>{t('Motif (facultatif)', 'Reason (optional)')} <input bind:value={note} maxlength="200" placeholder={t('ex. note de service du 12 mars', 'e.g. memo of 12 March')} /></label>
				<details class="decision">
					<summary>{t('Options de décision', 'Decision options')}</summary>
					<label><input type="checkbox" bind:checked={changement} /> {t('Changement de règle', 'Rule change')}</label>
					{#if changement}
						<label>{t('À partir du', 'From')} <input type="date" bind:value={effetLe} /></label>
						<label>
							{t('Valeur précédente attestée', 'Previous value on record')}
							<select bind:value={precedente}>
								<option value="">{t('Non établie', 'Not established')}</option>
								{#each versions as v (v.valeur)}
									<option value={v.valeur}>{v.valeur} {fait.unite}</option>
								{/each}
							</select>
						</label>
					{/if}
				</details>
				<div class="actions">
					<button type="submit">{t('Valider le choix', 'Confirm the choice')}</button>
					<button type="button" class="discret" onclick={() => (choix = null)}>{t('Annuler', 'Cancel')}</button>
				</div>
			</form>
		{/if}

		<div class={['versions', { deux: versions.length === 2 }]}>
			{#each versions as version (version.valeur)}
				{@const ecartee = fait.verite !== null && version.valeur !== fait.verite}
				<article class={{ conflit, ecartee }}>
					<p class="valeur">
						<span><b>{version.valeur}</b> {fait.unite}</span>
						{#if ecartee}<small>{t('écartée', 'dismissed')}</small>{:else if fait.verite !== null}<small>{t('retenue', 'kept')}</small>{/if}
					</p>
					<!-- Always there, so the two columns line up: what a wrong value has already cost is the reason to choose. -->
					<p class={['trace', { risque: version.donnee && (conflit || ecartee) }]}>
						{version.donnee
							? t(
									`Déjà donnée ${version.donnee} fois par une IA${version.simulee ? (version.simulee === version.donnee ? ' (simulation)' : ` (dont ${version.simulee} en simulation)`) : ''}`,
									`Already given ${version.donnee} times by an AI${version.simulee ? (version.simulee === version.donnee ? ' (simulated)' : ` (${version.simulee} of them simulated)`) : ''}`
								)
							: t('Jamais donnée par une IA', 'Never given by an AI')}
					</p>
					{#if versions.some((v) => v.date)}
						<p class="trace">
							{#if version.date}{t('Dernière modification :', 'Last modified:')} <time datetime={version.date}>{jour(version.date)}</time>{:else}{t('Page non datée', 'Undated page')}{/if}
						</p>
					{/if}
					<!-- Before the passages: the choice stays on screen without scrolling, the evidence sits right under it. -->
					{#if conflit && enAttente === null}
						<button onclick={() => (choix = { fait: fait.id, valeur: version.valeur })}>
							{t('Choisir', 'Choose')} {version.valeur} {fait.unite}
						</button>
					{/if}
					{#each version.enonces as enonce (enonce.section)}
						{@const s = session.section(enonce.section)}
						{@const [avant, cite, apres] = phrase(s.texte, enonce.citation)}
						<!-- One sentence per page, not the whole passage: the two values compare at a glance, the page is one click away. -->
						<figure>
							<blockquote>{avant}<mark>{cite}</mark>{apres}</blockquote>
							<figcaption>
								<a href={l(s.url)} target="_blank" rel="noreferrer">{nommer(s)}</a>
								<!-- Whose page it is: the owner's page is the one to trust when two disagree. -->
								<small>{session.equipe(s.id) ?? t('sans responsable connu', 'no known owner')}</small>
							</figcaption>
						</figure>
					{/each}
				</article>
			{/each}
		</div>

		{#if fait.verite !== null && session.incidentChoisi}<Reparer {session} {corpus} {laboAutorise} incident={session.incidentChoisi} />{/if}
	</section>
{/if}

<style>
	.ia {
		margin: 0 0 0.9rem;
		padding: 0.6rem 0.75rem;
		border-left: 4px solid var(--reparer);
		background: var(--fond);
	}
	.ia button {
		margin-top: 0.4rem;
	}
	.decision label {
		display: block;
		margin: 0.4rem 0;
	}
	.statut {
		margin: 0.6rem 0 0.9rem;
		padding: 0.6rem 0.75rem 0.65rem;
		background: color-mix(in srgb, var(--ton) 9%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ton) 45%, transparent);
	}
	.statut.conflit {
		--ton: var(--conflit);
	}
	.statut.desynchronise {
		--ton: var(--reparer);
	}
	.statut.accorde {
		--ton: var(--accord);
	}
	.statut strong {
		display: block;
		margin-bottom: 0.25rem;
		font: 700 0.8rem/1.2 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	strong.conflit {
		color: var(--conflit);
	}
	strong.desynchronise {
		color: var(--reparer);
	}
	strong.accorde {
		color: var(--accord);
	}
	.versions {
		display: grid;
		gap: 0.6rem;
	}
	/* Two values: side by side, which is the whole point of the screen. */
	@container (min-width: 24rem) {
		.versions.deux {
			grid-template-columns: 1fr 1fr;
		}
	}
	section {
		container-type: inline-size;
	}
	article {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		min-width: 0;
		padding: 0.7rem 0.75rem 0.75rem;
		background: var(--fond);
		border-top: 4px solid var(--accord);
	}
	article.conflit {
		border-top-color: var(--conflit);
	}
	article.ecartee {
		border-top-color: var(--surface-2);
		color: var(--discret);
	}
	.valeur {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.6rem;
		margin: 0;
		font: 600 0.95rem/1.2 var(--mono);
	}
	/* The number is what gets compared: it is the largest thing in the box, its unit follows quietly. */
	.valeur b {
		font-size: 2.4rem;
		line-height: 1;
		letter-spacing: -0.02em;
	}
	.risque {
		align-self: start;
		padding: 0.15rem 0.5rem;
		font-weight: 600;
		color: var(--conflit);
		box-shadow: inset 0 0 0 1px var(--conflit);
	}
	.ecartee .risque {
		color: var(--reparer);
		box-shadow: inset 0 0 0 1px var(--reparer);
	}
	article > button {
		width: 100%;
	}
	.ecartee .valeur span {
		text-decoration: line-through;
	}
	.valeur small {
		font-size: 0.75rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--accord);
	}
	.ecartee .valeur small {
		color: inherit;
	}
	.confirmer {
		display: grid;
		gap: 0.5rem;
		margin-bottom: 0.9rem;
		padding: 0.75rem;
		background: var(--fond);
		border-left: 4px solid var(--accord);
	}
	.confirmer p {
		margin: 0;
	}
	.confirmer label {
		display: grid;
		gap: 0.25rem;
		font-size: 0.85rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.note {
		display: block;
		margin: 0.3rem 0;
		font-style: italic;
	}
	.statut .discret {
		display: block;
		margin-top: 0.5rem;
	}
	figure {
		margin: 0;
	}
	figcaption {
		margin-top: 0.3rem;
		padding-inline-start: 0.7rem;
		font-size: 0.85rem;
	}
	figcaption small {
		display: block;
		color: var(--discret);
	}
	.ecartee mark {
		background: var(--discret);
	}
</style>
