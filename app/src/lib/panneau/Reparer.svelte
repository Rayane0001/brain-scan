<script lang="ts">
	import { visible } from './visible.ts';
	import type { Session } from './session.svelte.ts';

	// Repair: every page and every person still carrying another value than the decided one. A human approves each.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const personnes = $derived(session.aReparer.personnes);
</script>

{#if fait && (session.corrections.length || personnes.length)}
	<div class="reparer" {@attach visible('start')}>
		<p class="etiquette">Réparer</p>
		{#if session.etats[fait.id] === 'desynchronise'}
			<button onclick={() => session.toutApprouver(fait.id)}>Tout approuver</button>
		{:else}
			<p>Tout est approuvé.</p>
		{/if}
		{#if session.panne}<p role="alert">IA en panne : {session.panne}</p>{/if}

		{#if session.corrections.length}
			<h3>Pages qui disent encore autre chose</h3>
			<ul>
				{#each session.corrections as c (c.cle)}
					<li>
						<a href={c.section.url} target="_blank" rel="noreferrer">{c.section.page} · {c.section.titre}</a>
						<p><del>{c.enonce.citation}</del></p>
						<blockquote>{c.texte}</blockquote>
						<p class="trace">
							{c.parIA ? `Rédigé par ${session.modele}` : 'Remplacement mécanique'} ·
							{#if c.valide}
								vérifié par le code : la valeur décidée y est, l'ancienne n'y est plus
							{:else}
								<strong>refusé par le code : l'ancienne valeur y figure encore. À corriger à la main.</strong>
							{/if}
						</p>
						{#if c.approuvee}
							<em>Correction approuvée</em>
						{:else}
							<button onclick={() => session.approuverPage(fait.id, c.enonce.section)}>Approuver la correction</button>
							{#if session.modele}
								<button
									class="discret"
									disabled={session.attente}
									onclick={() => session.reformuler(fait.id, c.enonce.section)}
								>
									Reformuler avec l'IA
								</button>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if personnes.length}
			<h3>Personnes qui ont reçu une autre valeur</h3>
			<ul>
				{#each personnes as recu (recu.id)}
					<li>
						<p>
							<strong>{recu.destinataire}</strong> · {recu.date} · {recu.via} :
							<del>{recu.valeur_donnee} {fait.unite}</del>
						</p>
						{#if session.approuve.personnes.includes(recu.id)}
							<em>Prévenu · envoi simulé</em>
						{:else}
							<button onclick={() => session.prevenir(recu.id)}>Prévenir</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<style>
	.reparer {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 4px solid var(--orange);
	}
	.etiquette {
		margin-bottom: 0.6rem;
		color: var(--orange);
	}
	h3 {
		margin-top: 1.1rem;
	}
	li {
		padding: 0.7rem 0;
		border-top: 1px solid var(--surface-2);
	}
	li p {
		margin: 0.3rem 0;
	}
	blockquote {
		margin: 0.3rem 0;
		padding: 0.5rem 0.7rem;
		font-size: 0.85rem;
		background: var(--fond);
		border-left: 4px solid var(--jaune);
	}
	del {
		opacity: 0.7;
	}
	.trace {
		font-size: 0.8rem;
		opacity: 0.85;
	}
	.trace strong {
		color: var(--rouge);
	}
	em {
		font-style: normal;
		color: var(--jaune);
	}
	em::before {
		content: '✔ ';
	}
</style>
