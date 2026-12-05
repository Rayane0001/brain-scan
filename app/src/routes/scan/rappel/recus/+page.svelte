<script lang="ts">
	import { page } from '$app/state';
	import type { Classement, RecuTrace } from '@brainscan/moteur/rappel/index.ts';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { ExplorateurRecus } from '#lib/rappel/exploration/index.ts';
	import { sourceSession } from '#lib/rappel/centre/source.ts';
	import { incidentDe } from '#lib/rappel/centre/choix.ts';
	import ChoixIncident from '#lib/rappel/centre/ChoixIncident.svelte';
	import Badge from '#lib/rappel/centre/kit/Badge.svelte';
	import Liste from '#lib/rappel/centre/kit/Liste.svelte';
	import Tiroir from '#lib/rappel/centre/kit/Tiroir.svelte';
	import { CLASSEMENTS, ORDRE_CLASSEMENTS } from '#lib/rappel/centre/libelles.ts';

	type Ligne = { recu: RecuTrace; classement?: Classement; preuve?: string };
	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url));
	const lignes: Ligne[] = $derived(session.recus.map((recu) => ({ recu })));
	const source = $derived(sourceSession(session));
	const origine = { session: 'Réponse de la session', synthetique: 'Reçu synthétique', importe: 'Reçu importé' };
	let preuve = $state<Ligne | null>(null);
	let ouvert = $state(false);
	const cle = (l: Ligne) => l.recu.id;
</script>

<header class="vue-tete"><h1>Explorateur de reçus</h1></header>
<ChoixIncident tous />
{#if !incident && page.url.searchParams.has('incident') && page.url.searchParams.get('incident') !== 'tous'}
	<p role="status">Incident absent de cette session. Reçus de la session affichés.</p>
{/if}
{#if incident}
	{#key incident.id}<ExplorateurRecus {source} incident={incident.id} />{/key}
{:else}
{#key page.url.search}
	<Liste items={lignes} nom="reçus" {cle} filtre={page.url.searchParams.get('classement') ?? ''}
		texte={({ recu }) => [recu.id, recu.question, recu.destinataire, recu.via, recu.valeur_donnee].join(' ')}
		filtres={incident ? ORDRE_CLASSEMENTS.map((id) => ({ id, libelle: CLASSEMENTS[id].texte, test: (r: Ligne) => r.classement === id })) : []}
		tris={[{ id: 'recent', libelle: 'Plus récents', cmp: (a, b) => String(b.recu.date ?? '').localeCompare(String(a.recu.date ?? '')) },
			{ id: 'ancien', libelle: 'Plus anciens', cmp: (a, b) => String(a.recu.date ?? '').localeCompare(String(b.recu.date ?? '')) }]}>
		{#snippet ligne(l)}
			<div class="ligne">
				<div><strong>{l.recu.destinataire}</strong> · {l.recu.valeur_donnee} <small>{l.recu.via}</small>
					{#if l.classement}<Badge libelle={CLASSEMENTS[l.classement]} />{/if}
				</div>
				<button class="discret" onclick={() => { preuve = l; ouvert = true; }} aria-label="Voir la preuve du reçu {l.recu.id}">Voir la preuve</button>
			</div>
		{/snippet}
	</Liste>
{/key}
{/if}
<Tiroir bind:ouvert titre={preuve ? `Reçu ${preuve.recu.id}` : 'Preuve du reçu'}>
	{#if preuve}
		{@const recu = preuve.recu}
		{@const section = session.donnees.sections.find((s) => s.id === recu.section)}
		<p>{origine[recu.origine]}</p>
		<p>{recu.question}</p>
		<p>{recu.destinataire} · {recu.date || 'Date inconnue'} · {recu.via}</p>
		{#if preuve.preuve}<p><strong>Preuve :</strong> {preuve.preuve}</p>{/if}
		{#if section}<a href={section.url}>{section.page} · {section.titre}</a>{/if}
		{#if recu.commit}<p>Commit <code>{recu.commit}</code></p>{/if}
	{/if}
</Tiroir>

<style>
	.ligne, code { overflow-wrap: anywhere; }
</style>
