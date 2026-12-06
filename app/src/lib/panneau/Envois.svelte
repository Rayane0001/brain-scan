<script lang="ts">
	import { couper, nommer } from '#lib/assistant/reparation.ts';
	import { enumerer } from '#lib/responsables.ts';
	import type { Session } from './session.svelte.ts';

	// The outbox: what an approval sets in motion. Nothing leaves the browser and no document is touched:
	// it shows what would be sent, to the owners of the pages and to the people who were given another value.
	let { session }: { session: Session } = $props();

	// A text the check refused is never handed out as the fix.
	const MAIN = 'Marquée comme corrigée à la main.';

	// " (Équipe Finance)" after a page that has an owner, nothing after one that has none.
	const a = (section: string) => {
		const equipe = session.equipe(section);
		return equipe ? ` (${equipe})` : '';
	};

	let copie = $state(false);
	let refuse = $state(false);

	// The same content as plain text, to paste into a ticket or a message.
	const bilan = () =>
		[
			'Brain Scan · bilan de la visite (envois simulés)',
			...session.transmissions.map((t) => `Pour ${enumerer(t.equipes)} : ${t.texte}`),
			...session.reports.map(
				(c) =>
					`Page à corriger${a(c.section.id)} : ${c.section.page} · ${c.section.titre} (${c.section.url})\n${c.valide ? c.texte : MAIN}`
			),
			...session.envois.map((e) => `À ${e.recu.destinataire} : ${e.texte}`),
			...session.suivi.sansReponse.map((q) => `Question sans réponse dans la documentation : « ${q.question} »`)
		].join('\n\n');

	async function copier() {
		try {
			await navigator.clipboard.writeText(bilan());
			copie = true;
			refuse = false;
		} catch {
			refuse = true;
		}
	}
</script>

<section id="envois" aria-labelledby="titre-envois">
	<div class="tete">
		<h2 class="etiquette" id="titre-envois">Boîte d'envoi · simulée</h2>
		<button class="discret fermer" onclick={copier} onblur={() => (copie = false)}>{copie ? 'Copié' : 'Copier le bilan'}</button>
	</div>
	<p class="trace">Rien n'est envoyé et aucun document n'est modifié : voici ce qui partirait.</p>
	{#if refuse}<p role="alert">Le navigateur a refusé l'accès au presse-papiers.</p>{/if}

	{#if session.transmissions.length}
		<h3>Aux équipes qui doivent choisir · {session.transmissions.length}</h3>
		<ul>
			{#each session.transmissions as t (t.fait.id)}
				<li>
					<strong>Pour : {enumerer(t.equipes)}</strong>
					<p>{t.texte}</p>
				</li>
			{/each}
		</ul>
	{/if}

	{#if session.reports.length}
		<h3>Aux responsables des pages · {session.reports.length}</h3>
		<ul>
			{#each session.reports as c (c.cle)}
				{@const [avant, valeur, apres] = couper(c.texte, c.fait.verite ?? '')}
				<li>
					<a href={c.section.url} target="_blank" rel="noreferrer">{nommer(c.section)}</a>{a(c.section.id)}
					<p>
						{#if c.valide}À remplacer par : {avant}{#if valeur}<mark>{valeur}</mark>{/if}{apres}{:else}{MAIN}{/if}
					</p>
				</li>
			{/each}
		</ul>
	{/if}

	{#if session.envois.length}
		<h3>Aux personnes qui avaient reçu une autre valeur · {session.envois.length}</h3>
		<ul>
			{#each session.envois as envoi (envoi.recu.id)}
				<li>
					<strong>À {envoi.recu.destinataire}</strong>
					<p>{envoi.texte}</p>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.tete {
		align-items: center;
	}
	.trace {
		margin: 0.3rem 0 0;
	}
	h3:not(.etiquette) {
		margin-top: 1.1rem;
	}
	li {
		margin-top: 0.5rem;
		padding: 0.6rem 0.75rem 0.7rem;
		font-size: 0.95rem;
		background: var(--fond);
	}
	strong {
		font: 700 0.8rem/1.2 var(--mono);
		color: var(--reparer);
	}
	li p {
		margin: 0.25rem 0 0;
	}
</style>
