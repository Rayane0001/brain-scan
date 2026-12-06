<script lang="ts">
	import { l } from '#lib/traduire.ts';
	import { page } from '$app/state';
	import type { RecuTrace } from '@brainscan/moteur/rappel/index.ts';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { ExplorateurRecus } from '#lib/rappel/exploration/index.ts';
	import { sourceSession } from '#lib/rappel/centre/source.ts';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import ChoixIncident from '#lib/rappel/centre/ChoixIncident.svelte';
	import Liste from '#lib/rappel/centre/kit/Liste.svelte';
	import Tiroir from '#lib/rappel/centre/kit/Tiroir.svelte';

	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url, false));
	const source = $derived(sourceSession(session));
	const origine = { session: 'Réponse de la session', synthetique: 'Reçu synthétique', importe: 'Reçu importé' };
	let preuve = $state<RecuTrace | null>(null);
	let ouvert = $state(false);
</script>

<header class="vue-tete"><h1>Explorateur de reçus</h1></header>
<ChoixIncident tous />
{#if !incident && page.url.searchParams.has('incident')}
	<p role="status">Incident absent de cette session. Reçus de la session affichés.</p>
{/if}
{#if incident}
	{#key incident.id}<ExplorateurRecus {source} incident={incident.id} />{/key}
{:else}
{#key page.url.search}
	<Liste items={session.recus} nom="reçus" cle={(r) => r.id}
		texte={(recu) => [recu.id, recu.question, recu.destinataire, recu.via, recu.valeur_donnee].join(' ')}
		tris={[{ id: 'recent', libelle: 'Plus récents', cmp: (a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) },
			{ id: 'ancien', libelle: 'Plus anciens', cmp: (a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')) }]}>
		{#snippet ligne(recu)}
			<div class="ligne">
				<div><strong>{recu.destinataire}</strong> · {recu.valeur_donnee} <small>{recu.via}</small>
				</div>
				<button class="discret" onclick={() => { preuve = recu; ouvert = true; }} aria-label="Voir la preuve du reçu {recu.id}">Voir la preuve</button>
			</div>
		{/snippet}
	</Liste>
{/key}
{/if}
<Tiroir bind:ouvert titre={preuve ? `Reçu ${preuve.id}` : 'Preuve du reçu'}>
	{#if preuve}
		{@const recu = preuve}
		{@const section = session.donnees.sections.find((s) => s.id === recu.section)}
		<p>{origine[recu.origine]}</p>
		<p>{recu.question}</p>
		<p>{recu.destinataire} · {recu.date || 'Date inconnue'} · {recu.via}</p>
		{#if section}<a href={l(section.url)}>{section.page} · {section.titre}</a>{/if}
		{#if recu.commit}<p>Commit <code>{recu.commit}</code></p>{/if}
	{/if}
</Tiroir>

<style>
	.ligne, code { overflow-wrap: anywhere; }
</style>
