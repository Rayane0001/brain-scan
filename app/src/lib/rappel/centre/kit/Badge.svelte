<script lang="ts">
	import type { Libelle } from '../libelles.ts';

	// A state as icon + words, tinted by its tone: colour is never the only cue.
	let { libelle, compte }: { libelle: Libelle; compte?: number } = $props();
</script>

<span class="badge {libelle.ton}"><span aria-hidden="true">{libelle.icone}</span>{libelle.texte}{#if compte !== undefined}<b>{compte.toLocaleString('fr-FR')}</b>{/if}</span>

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 0.4em;
		padding: 0.15rem 0.55rem;
		font-size: 0.8rem;
		line-height: 1.3;
		white-space: nowrap;
		border-radius: 999px;
		box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 45%, transparent);
	}
	.badge b { font: 600 0.8rem var(--police-code); }
	.conflit { color: var(--conflit); }
	.reparer { color: var(--reparer); }
	.neutre { color: var(--neutre); }
	.encre { color: var(--encre); }
</style>
