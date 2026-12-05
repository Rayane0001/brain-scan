<script lang="ts">
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import Reparer from '../rappel/Reparer.svelte';
	import type { Session } from './session.svelte';

	// Decide, then repair: the two steps on one fact.
	let { session }: { session: Session } = $props();

	const fait = $derived(session.faitChoisi);
	const section = (id: string) => session.donnees.sections.find((s) => s.id === id);
	let changement = $state(false);
	let effetLe = $state('');
	let precedente = $state('');

	function decider(id: string, valeur: string) {
		session.trancher(id, valeur, undefined, {
			nature: changement ? 'changement' : 'correction',
			effetLe: changement ? effetLe || null : null,
			valeurPrecedente: changement ? precedente || null : null,
			exceptions: []
		});
	}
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

		<details class="decision">
			<summary>Options de décision</summary>
			<label><input type="checkbox" bind:checked={changement} /> Changement de règle</label>
			{#if changement}
				<label>À partir du <input type="date" bind:value={effetLe} /></label>
				<label>
					Valeur précédente attestée
					<select bind:value={precedente}>
						<option value="">Non établie</option>
						{#each [...new Set(fait.enonces.map((e) => e.valeur))] as valeur (valeur)}
							<option value={valeur}>{valeur} {fait.unite}</option>
						{/each}
					</select>
				</label>
			{/if}
		</details>
		<ul>
			{#each fait.enonces as enonce (`${enonce.section}:${enonce.valeur}`)}
				{@const s = section(enonce.section)}
				<li>
					<blockquote>{s?.texte}</blockquote>
					<a href={s?.url} target="_blank" rel="noreferrer">{s?.page} · {s?.titre}</a>
					{#if (enConflit(fait) || fait.verite !== null) && (enonce.valeur !== fait.verite || changement)}
						<button onclick={() => decider(fait.id, enonce.valeur)}>
							Trancher : {enonce.valeur} {fait.unite}
						</button>
					{/if}
				</li>
			{/each}
		</ul>

		{#if session.incidentChoisi}
			<Reparer {session} incident={session.incidentChoisi} />
		{/if}
	</section>
{/if}

<style>
	.decision label { display: block; margin: .4rem 0; }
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
