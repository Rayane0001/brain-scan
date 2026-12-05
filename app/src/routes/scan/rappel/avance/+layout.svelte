<script lang="ts">
	import { annoncer } from '#lib/rappel/centre/bandeau.svelte.ts';
	import { fournirLab } from '#lib/lab/contexte.ts';
	import { Lab } from '#lib/lab/lab.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	// svelte-ignore state_referenced_locally (one simulation per visit: the advanced views offer no corpus switch)
	const lab = new Lab(data.corpusLab);
	fournirLab(lab);

	annoncer(() => {
		const incident = Object.values(lab.registre.incidents).at(-1);
		return {
			genre: 'simulation',
			source: lab.scenario ? `Scénario : ${lab.scenario.donnees.faits[0].sujet}` : 'Scénario en cours de saisie',
			incident: incident?.id ?? null,
			version: incident?.version ?? null
		};
	});
</script>

{@render children()}
