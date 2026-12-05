<script lang="ts">
	import { clePage, enConflit } from '@brainscan/moteur/moteur.ts';
	import type { Session } from './session.svelte';

	// Decide, then repair: the two steps on one fact.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const section = (id: string) => session.donnees.sections.find((s) => s.id === id);
</script>

{#if fait}
	<section aria-labelledby="titre-fait">
		<h2 id="titre-fait">{fait.sujet}</h2>

		{#if enConflit(fait)}
			<p class="alerte">
				Les pages se contredisent. L'assistant ne répond pas sur ce point tant que personne n'a tranché.
			</p>
		{:else if fait.verite !== null}
			<p>Tranché : <strong>{fait.verite} {fait.unite}</strong> (par {fait.tranche_par})</p>
		{/if}

		<ul>
			{#each fait.enonces as enonce (enonce.section)}
				{@const s = section(enonce.section)}
				<li>
					<blockquote>{s?.texte}</blockquote>
					<a href={s?.url} target="_blank" rel="noreferrer">{s?.page} · {s?.titre}</a>
					{#if enConflit(fait)}
						<button onclick={() => session.trancher(fait.id, enonce.valeur)}>
							Trancher : {enonce.valeur} {fait.unite}
						</button>
					{/if}
				</li>
			{/each}
		</ul>

		{#if fait.verite !== null && (session.aReparer.pages.length || session.aReparer.personnes.length)}
			<h3>Réparer</h3>
			{#if session.etats[fait.id] === 'desynchronise'}
				<button onclick={() => session.toutApprouver(fait.id)}>Tout approuver</button>
			{/if}

			<h4>Pages qui disent encore autre chose</h4>
			<ul>
				{#each session.aReparer.pages as enonce (enonce.section)}
					<li>
						{section(enonce.section)?.page} : « {enonce.citation} » → {fait.verite} {fait.unite}
						{#if session.approuve.pages.includes(clePage(fait.id, enonce.section))}
							<em>Correction approuvée</em>
						{:else}
							<button onclick={() => session.approuverPage(fait.id, enonce.section)}>Approuver la correction</button>
						{/if}
					</li>
				{/each}
			</ul>

			<h4>Personnes qui ont reçu une autre valeur</h4>
			<ul>
				{#each session.aReparer.personnes as recu (recu.id)}
					<li>
						{recu.destinataire}, le {recu.date}, via {recu.via} : {recu.valeur_donnee} {fait.unite}
						{#if session.approuve.personnes.includes(recu.id)}
							<em>Prévenu (envoi simulé)</em>
						{:else}
							<button onclick={() => session.prevenir(recu.id)}>Prévenir</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.alerte {
		border-left: 3px solid var(--rouge);
		padding-left: 0.6rem;
	}
	ul {
		list-style: none;
		padding: 0;
	}
	li {
		margin-bottom: 0.8rem;
	}
	blockquote {
		margin: 0 0 0.3rem;
		padding: 0.5rem 0.7rem;
		background: var(--surface-2);
	}
	a {
		color: var(--jaune);
	}
</style>
