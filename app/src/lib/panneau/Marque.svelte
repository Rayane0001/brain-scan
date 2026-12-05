<script lang="ts">
	import type { EtatFait } from '@brainscan/moteur/types.ts';

	// Each state has its own shape, so it never reads by colour alone.
	let { etat }: { etat: EtatFait } = $props();

	const FORMES: Record<EtatFait, string> = {
		accorde: 'M6 1a5 5 0 1 0 0 10A5 5 0 0 0 6 1z',
		conflit: 'M6 .8 11.6 11H.4z',
		desynchronise: 'M6 .4 11.6 6 6 11.6.4 6z'
	};
</script>

<svg class={etat} viewBox="0 0 12 12" aria-hidden="true"><path d={FORMES[etat]} /></svg>

<style>
	svg {
		flex: none;
		width: 0.75em;
		height: 0.75em;
		fill: currentColor;
	}
	.accorde {
		color: var(--accord);
	}
	.conflit {
		color: var(--conflit);
	}
	.desynchronise {
		color: var(--reparer);
	}
</style>
