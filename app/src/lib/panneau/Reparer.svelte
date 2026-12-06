<script lang="ts">
	import { contient, couper, jour, nommer } from '#lib/assistant/reparation.ts';
	import { retourEnHaut, visible } from './visible.ts';
	import type { Session } from './session.svelte.ts';

	// Repair: every page and every person still carrying another value than the decided one. A human approves each.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const personnes = $derived(session.aReparer.personnes);
	const total = $derived(session.corrections.length + personnes.length);
	const faites = $derived(
		session.corrections.filter((c) => c.approuvee).length +
			personnes.filter((r) => session.approuve.personnes.includes(r.id)).length
	);

	// An approved page goes back to the company's own wiki: its corrected text, one click away.
	let copiee = $state<string | null>(null);
	let refus = $state(false);
	async function copier(cle: string, texte: string) {
		refus = false;
		try {
			await navigator.clipboard.writeText(texte);
			copiee = cle;
		} catch {
			refus = true;
		}
	}
</script>

{#if fait && fait.verite !== null && total}
	{@const verite = fait.verite}
	<div class="reparer" {@attach visible('start')}>
		<div class="tete">
			<h3 class="etiquette">Réparer · {faites} / {total}</h3>
			{#if faites < total}
				<button onclick={() => session.toutApprouver(fait.id)}>Tout approuver</button>
			{:else}
				<p class="ok" {@attach retourEnHaut}>
					Tout est approuvé.
					{#if session.envois.length}<a href="#envois">Voir les messages à envoyer</a>{/if}
				</p>
			{/if}
		</div>
		{#if session.panne}<p role="alert">IA en panne : {session.panne}</p>{/if}
		{#if refus}<p role="alert">Le navigateur a refusé l'accès au presse-papiers : sélectionnez le texte à la main.</p>{/if}

		{#if session.corrections.length}
			<h3>{session.corrections.every((c) => c.approuvee) ? 'Pages corrigées' : 'Pages qui disent encore autre chose'}</h3>
			<ul>
				{#each session.corrections as c (c.cle)}
					{@const [avant, valeur, apres] = couper(c.texte, verite)}
					<li>
						<a href={c.section.url} target="_blank" rel="noreferrer">{nommer(c.section)}</a>
						<p class="avant"><del>{c.enonce.citation}</del></p>
						<blockquote>{avant}{#if valeur}<mark>{valeur}</mark>{/if}{apres}</blockquote>
						<p class="trace">
							{c.parIA ? `Rédigé par ${session.modele}` : c.brouillon ? 'Mots remplacés tels quels, à relire' : 'Correction automatique'} ·
							{#if c.valide}
								vérifiée par le code : {contient(c.texte, verite) ? "la nouvelle valeur y est, l'ancienne n'y est plus" : "l'ancienne règle n'y est plus"}
							{:else}
								<strong>refusé par le code : l'ancienne valeur y figure encore. À corriger à la main.</strong>
							{/if}
						</p>
						{#if c.approuvee}
							<div class="actions">
								<p class="ok">Correction approuvée</p>
								<button class="discret" onclick={() => copier(c.cle, c.texte)}>
									{copiee === c.cle ? 'Texte copié' : 'Copier le texte corrigé'}
								</button>
							</div>
						{:else}
							<div class="actions">
								<button class="discret" onclick={() => session.approuverPage(fait.id, c.enonce.section)}>
									{c.valide ? 'Approuver la correction' : 'Marquer comme corrigée à la main'}
								</button>
								{#if session.modele}
									<button
										class="discret"
										disabled={session.attente}
										onclick={() => session.reformuler(fait.id, c.enonce.section)}
									>
										Reformuler avec l'IA
									</button>
								{/if}
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if personnes.length}
			<h3>Personnes qui ont reçu une autre valeur</h3>
			<ul>
				{#each personnes as recu (recu.id)}
					<li class="personne">
						<p>
							<strong>{recu.destinataire}</strong>
							a reçu la réponse <del>{recu.valeur_donnee} {fait.unite}</del>
							<span class="trace">le {jour(recu.date)} · {recu.via}</span>
						</p>
						{#if session.approuve.personnes.includes(recu.id)}
							<p class="ok">Prévenu · envoi simulé</p>
						{:else}
							<button class="discret" onclick={() => session.prevenir(recu.id)}>Prévenir</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<style>
	.reparer {
		margin-top: 1.1rem;
		padding-top: 0.9rem;
		border-top: 4px solid var(--reparer);
		scroll-margin-top: 4.9rem;
	}
	.tete {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		min-height: 2.75rem;
	}
	.etiquette {
		color: var(--reparer);
	}
	h3:not(.etiquette) {
		margin-top: 1.1rem;
	}
	ul {
		margin-top: 0.5rem;
	}
	li {
		display: grid;
		gap: 0.45rem;
		padding: 0.75rem 0;
		border-top: 1px solid var(--surface-2);
	}
	li p {
		margin: 0;
	}
	li > a {
		font-size: 0.9rem;
	}
	.avant {
		font-size: 0.9rem;
		color: var(--discret);
	}
	.trace strong {
		color: var(--conflit);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1rem;
	}
	.personne {
		grid-template-columns: 1fr auto;
		align-items: center;
	}
	.personne .trace {
		display: block;
	}
</style>
