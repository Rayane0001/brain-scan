<script lang="ts">
	import type { EtatNoeud } from '@brainscan/moteur/types.ts';

	// A neuron's shape as a small glyph, drawn like the shader draws it, so a state reads without colour.
	let { etat }: { etat: EtatNoeud | 'choisi' } = $props();
</script>

<i class="forme {etat}" aria-hidden="true"></i>

<style>
	.forme {
		display: inline-block;
		flex: none;
		width: 0.8rem;
		height: 0.8rem;
		box-sizing: border-box;
		vertical-align: -0.1em;
	}
	.neutre {
		border-radius: 50%;
		background: var(--neutre);
		scale: 0.45;
	}
	.accorde {
		border-radius: 50%;
		background: var(--accord);
		scale: 0.75;
	}
	.conflit {
		border-radius: 50%;
		background: radial-gradient(var(--conflit) 32%, transparent 36% 58%, var(--conflit) 62% 74%, transparent 78%);
	}
	.desynchronise {
		border: 2px solid var(--reparer);
		rotate: 45deg;
		scale: 0.75;
	}
	.choisi {
		background:
			linear-gradient(var(--encre) 0 0) 0 0 / 35% 2px no-repeat,
			linear-gradient(var(--encre) 0 0) 0 0 / 2px 35% no-repeat,
			linear-gradient(var(--encre) 0 0) 100% 100% / 35% 2px no-repeat,
			linear-gradient(var(--encre) 0 0) 100% 100% / 2px 35% no-repeat;
	}
</style>
