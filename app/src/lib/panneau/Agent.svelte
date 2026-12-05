<script lang="ts">
	import type { Proposition } from '@brainscan/moteur/agent.ts';
	import { TYPES } from './types-noeud.ts';
	import type { Session } from './session.svelte.ts';

	// The agent reads the whole brain and proposes; nothing changes until a human applies a proposal, one click each.
	let { session }: { session: Session } = $props();

	const EXEMPLES = ['Quels conflits trancher en premier, et pourquoi ?', 'Relie les outils aux équipes qui les utilisent', 'Quels rôles manquent au cerveau ?'];
	let consigne = $state('');
	// Applied or set aside, per proposal object: a new answer brings new objects, so this needs no reset.
	let traitees = $state.raw(new Map<Proposition, 'appliquee' | 'ecartee'>());
	const marquer = (p: Proposition, etat: 'appliquee' | 'ecartee') => (traitees = new Map(traitees).set(p, etat));

	const nom = (id: string) => `« ${session.noeuds.find((n) => n.id === id)?.libelle ?? id} »`;
	function decrire(p: Proposition) {
		if (p.type === 'ajout') return `Ajouter ${TYPES[p.genre].toLowerCase()} « ${p.libelle} »${p.liens.length ? `, relié à ${p.liens.map(nom).join(', ')}` : ''}`;
		if (p.type === 'lien') return `Relier ${nom(p.source)} et ${nom(p.cible)}`;
		if (p.type === 'suppression') return `Retirer ${nom(p.noeud)}`;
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
		<label class="etiquette" id="titre-agent" for="consigne">Demander à l'IA d'agir sur le cerveau</label>
		<div class="champ">
			<input id="consigne" bind:value={consigne} autocomplete="off" maxlength="500" placeholder="ex. range les outils de la finance" />
			<button disabled={session.attente}>Lancer</button>
		</div>
	</form>
	<p class="trace">Elle cherche, lit les pages et les voisins, puis propose. Vous appliquez chaque proposition, ou non.</p>

	{#if !session.conseil}
		<ul class="exemples" aria-label="Demandes préparées">
			{#each EXEMPLES as exemple (exemple)}
				<li><button type="button" class="discret" onclick={() => lancer(exemple)}>{exemple}</button></li>
			{/each}
		</ul>
	{/if}

	<div aria-live="polite">
		{#if session.conseil}
			{@const { consigne: demande, texte, propositions, panne } = session.conseil}
			<div class={['conseil', { attente: session.attente && !texte && !panne }]} data-testid="conseil">
				<p class="question">« {demande} »</p>
				{#if panne}
					<p role="alert">IA en panne : {panne}</p>
				{:else if session.attente && !texte}
					<p>L'agent lit le cerveau…</p>
				{:else}
					{#if texte}<p>{texte}</p>{/if}
					{#if !propositions.length}<p class="trace">Aucune modification proposée.</p>{/if}
					<ol>
						{#each propositions as p, i (i)}
							{@const etat = traitees.get(p)}
							{@const perimee = etat ? null : session.refus(p)}
							{#if etat !== 'ecartee'}
								<li class={[p.type, { faite: etat === 'appliquee' }]}>
									<p><b>{decrire(p)}</b></p>
									<q>{p.raison}</q>
									{#if etat === 'appliquee'}
										<p class="trace">Appliquée{p.type === 'lien' ? ' · clic droit sur le lien pour le retirer' : " · annulable dans l'historique"}.</p>
									{:else if perimee}
										<p class="trace">Plus applicable : {perimee}</p>
									{:else}
										<div class="actions">
											<button
												onclick={() => {
													session.appliquer(p);
													marquer(p, 'appliquee');
												}}>Appliquer</button
											>
											<button class="discret" onclick={() => marquer(p, 'ecartee')}>Écarter</button>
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
	label {
		margin-bottom: 0.5rem;
	}
	.trace {
		margin: 0.5rem 0 0;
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
