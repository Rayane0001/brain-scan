<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { chemin } from '#lib/traduire.ts';
	import { lireSession } from '#lib/panneau/contexte.ts';
	import { lien } from './bandeau.svelte.ts';
	import { incidentDe } from './choix.ts';

	let { tous = false }: { tous?: boolean } = $props();
	const session = lireSession();
	const incident = $derived(incidentDe(session, page.url, !tous));
</script>

{#if session.incidents.length}
	<label class="choix">Incident
		<select value={incident?.id ?? ''} onchange={(e) => void goto(lien(chemin(), page.url, { incident: e.currentTarget.value || null }))}>
			{#if tous}<option value="">Tous les reçus de la session</option>
			{:else if !incident}<option value="" disabled>Choisir une décision</option>{/if}
			{#each session.incidents.toReversed() as i (i.id)}
				<option value={i.id}>{session.faits.find((f) => f.id === i.fait)?.sujet ?? i.fait} · v{i.version} · {i.statut}</option>
			{/each}
		</select>
	</label>
{/if}

<style>
	.choix { display: grid; gap: .3rem; max-width: 32rem; margin-bottom: 1.2rem; }
	select { min-width: 0; width: 100%; }
</style>
