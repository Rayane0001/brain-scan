<script lang="ts">
	import { t } from '#lib/traduire.ts';
	import type { Proposition } from '@brainscan/moteur/agent.ts';
	import { TYPES } from './types-noeud.ts';
	import type { Session } from './session.svelte.ts';

	// The agent reads the whole brain and proposes. What the visitor allows it applies alone; the rest waits for one click each.
	// Either way every change lands in the history, where it can be undone.
	let { session }: { session: Session } = $props();

	// Only what this brain can act on: pasted pages have no tools nor teams to relate.
	const present = (type: string) => session.noeuds.some((n) => n.type === type);
	const exemples = $derived([
		t('Quels conflits trancher en premier, et pourquoi ?', 'Which conflicts should be settled first, and why?'),
		...(present('outil') && present('equipe') ? [t('Relie les outils aux équipes qui les utilisent', 'Link the tools to the teams that use them')] : []),
		t('Quels rôles manquent au cerveau ?', 'Which roles are missing from the brain?')
	]);
	const DROITS = [
		['ajout', t('ajouter des nœuds', 'add nodes')],
		['lien', t('relier des nœuds', 'link nodes')],
		['suppression', t('retirer des nœuds ajoutés', 'remove added nodes')],
		['retrait', t('retirer des liens', 'remove links')],
		['choix', t('choisir la valeur d’un conflit', 'choose the value of a conflict')]
	] as const;
	let consigne = $state('');
	// Applied or set aside, per proposal object: a new answer brings new objects, so this needs no reset.
	let traitees = $state.raw(new Map<Proposition, 'appliquee' | 'ecartee'>());
	const marquer = (p: Proposition, etat: 'appliquee' | 'ecartee') => (traitees = new Map(traitees).set(p, etat));

	const nom = (id: string) => `« ${session.noeuds.find((n) => n.id === id)?.libelle ?? id} »`;
	function decrire(p: Proposition) {
		if (p.type === 'ajout') return `Ajouter ${TYPES[p.genre].toLowerCase()} « ${p.libelle} »${p.liens.length ? `, relié à ${p.liens.map(nom).join(', ')}` : ''}`;
		if (p.type === 'lien') return `Relier ${nom(p.source)} et ${nom(p.cible)}`;
		if (p.type === 'suppression') return `Retirer ${nom(p.noeud)}`;
		if (p.type === 'retrait') return `Délier ${nom(p.source)} et ${nom(p.cible)}`;
		const fait = session.faits.find((f) => f.id === p.fait);
		return `Retenir ${p.valeur} ${fait?.unite ?? ''} pour « ${fait?.sujet ?? p.fait} »`;
	}

	function lancer(texte: string) {
		if (!texte.trim() || session.attente) return;
		consigne = '';
		return session.consulter(texte.trim());
	}
</script>

<section aria-labelledby="titre-agent">
	<form
		onsubmit={(e) => {
			e.preventDefault();
			lancer(consigne);
		}}
	>
		<label class="etiquette" id="titre-agent" for="consigne">{t("Demander à l'IA d'agir sur le cerveau", 'Ask the AI to act on the brain')}</label>
		<div class="champ">
			<input id="consigne" bind:value={consigne} autocomplete="off" maxlength="500" placeholder={t('ex. quels faits n’ont pas de responsable ?', 'e.g. which facts have no owner?')} />
			<button disabled={session.attente}>{t('Lancer', 'Run')}</button>
		</div>
	</form>
	<p class="trace">{t("Elle cherche, lit les pages et les voisins, puis propose. Ce que vous l'autorisez à faire, elle l'applique seule.", 'It searches, reads the pages and their neighbours, then proposes. What you allow it to do, it applies on its own.')}</p>
	{#if session.incidentsActifs.length}
		<p class="trace">{t('L’agent peut aussi lire les incidents Rappel et leurs reçus pseudonymisés.', 'The agent can also read the Rappel incidents and their pseudonymised receipts.')}</p>
	{/if}
	<fieldset>
		<legend>{t("Sans vous demander, l'IA peut :", 'Without asking you, the AI may:')}</legend>
		{#each DROITS as [type, libelle] (type)}
			<label><input type="checkbox" checked={session.autorise.includes(type)} onchange={(e) => session.autoriser(type, e.currentTarget.checked)} /> {libelle}</label>
		{/each}
	</fieldset>

	{#if !session.conseil}
		<ul class="exemples" aria-label={t('Demandes préparées', 'Ready-made requests')}>
			{#each exemples as exemple (exemple)}
				<li><button type="button" class="discret" onclick={() => lancer(exemple)}>{exemple}</button></li>
			{/each}
		</ul>
	{/if}

	<div aria-live="polite">
		{#if session.conseil}
			{@const { consigne: demande, texte, propositions, panne, appliquees } = session.conseil}
			<div class={['conseil', { attente: session.attente && !texte && !panne }]} data-testid="conseil">
				<p class="question">« {demande} »</p>
				{#if panne}
					<p role="alert">{t('IA en panne :', 'AI unavailable:')} {panne}</p>
				{:else if session.attente && !texte}
					<p>{t("L'agent lit le cerveau…", 'The agent is reading the brain…')}</p>
				{:else}
					{#if texte}<p class="texte">{texte}</p>{/if}
					{#if !propositions.length}<p class="trace">{t('Aucune modification proposée.', 'No change proposed.')}</p>{/if}
					<ol>
						{#each propositions as p, i (i)}
							{@const etat = traitees.get(p) ?? (appliquees.includes(p) ? 'auto' : undefined)}
							{@const perimee = etat ? null : session.refus(p)}
							{#if etat !== 'ecartee'}
								<li class={[p.type, { faite: etat === 'appliquee' || etat === 'auto' }]}>
									<p><b>{decrire(p)}</b></p>
									<q>{p.raison}</q>
									{#if etat === 'appliquee' || etat === 'auto'}
										<p class="trace">{etat === 'auto' ? t("Appliquée par l'IA, autorisée", 'Applied by the AI, allowed') : t('Appliquée', 'Applied')} · {t("annulable dans l'historique.", 'can be undone in the history.')}</p>
									{:else if perimee}
										<p class="trace">{t('Plus applicable :', 'No longer applicable:')} {perimee}</p>
									{:else}
										<div class="actions">
											<button
												onclick={() => {
													session.appliquer(p);
													marquer(p, 'appliquee');
												}}>{t('Appliquer', 'Apply')}</button
											>
											<button class="discret" onclick={() => marquer(p, 'ecartee')}>{t('Écarter', 'Dismiss')}</button>
										</div>
									{/if}
								</li>
							{/if}
						{/each}
					</ol>
				{/if}
			</div>
		{/if}
	</div>
</section>

<style>
	.texte {
		white-space: pre-line;
	}
	label {
		margin-bottom: 0.5rem;
	}
	.trace {
		margin: 0.5rem 0 0;
	}
	fieldset {
		display: grid;
		gap: 0.2rem;
		margin: 0.7rem 0 0;
		padding: 0.5rem 0.7rem 0.6rem;
		border: 1px solid var(--surface-2);
		font-size: 0.85rem;
	}
	legend {
		padding-inline: 0.3rem;
		color: var(--discret);
	}
	fieldset label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.9rem;
		margin: 0;
	}
	fieldset input {
		min-height: 0;
		margin: 0;
		accent-color: var(--accord);
	}
	@media (pointer: coarse) {
		fieldset label {
			min-height: 2.75rem;
		}
	}
	.exemples {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0.7rem 0 0;
		padding: 0;
		list-style: none;
	}
	.exemples button {
		min-height: 2.25rem;
		padding-block: 0.35rem;
		font: 400 0.85rem/1.3 system-ui, sans-serif;
		text-align: left;
	}
	@media (pointer: coarse) {
		.exemples button {
			min-height: 2.75rem;
		}
	}
	.conseil {
		margin-top: 0.8rem;
		padding: 0.7rem 0.9rem 0.8rem;
		background: var(--fond);
		border-top: 4px solid var(--machine);
	}
	.conseil > p {
		margin: 0.35rem 0 0;
	}
	.question {
		color: var(--discret);
	}
	.attente {
		animation: attente 1.2s ease-in-out infinite alternate;
	}
	@keyframes attente {
		from {
			border-top-color: var(--surface-2);
		}
	}
	ol {
		display: grid;
		gap: 0.5rem;
		margin: 0.7rem 0 0;
		padding: 0;
		list-style: none;
	}
	ol li {
		padding: 0.55rem 0.7rem;
		background: var(--surface);
		border-left: 4px solid var(--accord);
	}
	ol li.suppression,
	ol li.retrait,
	ol li.choix {
		border-left-color: var(--conflit);
	}
	ol li.faite {
		border-left-color: var(--surface-2);
		color: var(--discret);
	}
	ol li p {
		margin: 0;
	}
	q {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.85rem;
		font-style: italic;
		color: var(--discret);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
</style>
