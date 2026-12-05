<script lang="ts">
	import '@brainscan/cerveau/tokens.css';
	import '#lib/ui.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta
		name="description"
		content="Brain Scan montre où les documents d'une entreprise se contredisent, empêche l'IA de répondre sur ce point, fait choisir la bonne valeur par un humain, puis répare ce qui en dépend."
	/>
</svelte:head>

{@render children()}
