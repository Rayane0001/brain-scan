<script lang="ts">
	import type { EvenementAudit } from '@brainscan/moteur/rappel/index.ts';
	import Liste from '#lib/rappel/centre/kit/Liste.svelte';

	// The registry's own journal, newest first. Shared by the simulation and the session views.
	let { journal }: { journal: readonly EvenementAudit[] } = $props();
	const ACTIONS: Record<EvenementAudit['type'], string> = {
		ouvrir: 'Incident ouvert', proposer: 'Correction proposée', approuver: 'Correction approuvée',
		desapprouver: 'Correction désapprouvée', approuverTout: 'Approbation groupée',
		rejeter: 'Correction rejetée', revue: 'Mise en revue manuelle', envoyer: 'Envoi simulé', clore: 'Incident clos',
		rouvrir: 'Décision reprise', obsolete: 'Rendue obsolète'
	};
	const lignes = $derived(journal.map((e, i) => ({ e, i })).toReversed());
	const filtres = (Object.keys(ACTIONS) as EvenementAudit['type'][]).map((t) => ({ id: t, libelle: ACTIONS[t], test: (x: { e: EvenementAudit }) => x.e.type === t }));
	const heure = (t: string) => new Date(t).toLocaleTimeString('fr-FR');
</script>

<Liste items={lignes} nom="événements" {filtres} parPage={15} cle={(x) => String(x.i)}
	texte={(x) => `${ACTIONS[x.e.type]} ${x.e.incident} ${x.e.correction ?? ''}`} vide="Aucun événement : le journal se remplit à chaque action sur un incident.">
	{#snippet ligne({ e })}
		<div class="ligne">
			<span><time datetime={e.t}>{heure(e.t)}</time> · <b>{ACTIONS[e.type]}</b></span>
			<span class="ref">{e.correction ?? e.incident} · v{e.version}{e.decision ? ` · ${e.decision}` : ''}</span>
		</div>
	{/snippet}
</Liste>

<style>
	time { font-family: var(--police-code); font-size: 0.8rem; color: var(--neutre); }
	.ref { font: 0.78rem var(--police-code); color: var(--discret); overflow-wrap: anywhere; }
</style>
