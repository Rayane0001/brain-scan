<script lang="ts">
	import { l, t } from '#lib/traduire.ts';
	import { couper, nommer } from '#lib/assistant/reparation.ts';
	import { enumerer } from '#lib/responsables.ts';
	import Repli from './Repli.svelte';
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

<Repli id="titre-envois" ancre="envois" titre={t("Boîte d'envoi · simulée", 'Outbox · simulated')}>
	<div class="tete">
		<p class="trace">{t("Rien n'est envoyé : voici ce qui partirait.", 'Nothing is sent: this is what would go out.')}</p>
		<button class="discret fermer" onclick={copier} onblur={() => (copie = false)}>{copie ? t('Copié', 'Copied') : t('Copier le bilan', 'Copy the summary')}</button>
	</div>
	{#if refuse}<p role="alert">{t("Le navigateur a refusé l'accès au presse-papiers.", 'The browser refused access to the clipboard.')}</p>{/if}

	{#if session.transmissions.length}
		<h3>{t('Aux équipes qui doivent choisir', 'To the teams that must choose')} · {session.transmissions.length}</h3>
		<ul>
			{#each session.transmissions as tr (tr.fait.id)}
				<li>
					<strong>{t('Pour :', 'For:')} {enumerer(tr.equipes, t('et', 'and'))}</strong>
					<p>{tr.texte}</p>
				</li>
			{/each}
		</ul>
	{/if}

	{#if session.reports.length}
		<h3>{t('Aux responsables des pages', 'To the page owners')} · {session.reports.length}</h3>
		<ul>
			{#each session.reports as c (c.cle)}
				{@const [avant, valeur, apres] = couper(c.texte, c.fait.verite ?? '')}
				<li>
					<a href={l(c.section.url)} target="_blank" rel="noreferrer">{nommer(c.section)}</a>{a(c.section.id)}
					<p>
						{#if c.valide}{t('À remplacer par :', 'To be replaced by:')} {avant}{#if valeur}<mark>{valeur}</mark>{/if}{apres}{:else}{MAIN}{/if}
					</p>
				</li>
			{/each}
		</ul>
	{/if}

	{#if session.envois.length}
		<h3>{t('Aux personnes qui avaient reçu une autre valeur', 'To the people who had received another value')} · {session.envois.length}</h3>
		<ul>
			{#each session.envois as envoi (envoi.recu.id)}
				<li>
					<strong>{t('À', 'To')} {envoi.recu.destinataire}</strong>
					<p>{envoi.texte}</p>
				</li>
			{/each}
		</ul>
	{/if}
</Repli>

<style>
	.tete {
		align-items: center;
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
