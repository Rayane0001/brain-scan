<script lang="ts">
	// The brain's tokens bring the charter's faces, with JetBrains Mono in 400/600; the panel's figures use 700.
	// Latin subset only: a subset small enough to be inlined as a data: URL would be refused by the font-src policy.
	import '@fontsource/jetbrains-mono/latin-700.css';
	import '@brainscan/cerveau/tokens.css';
	import '#lib/ui.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const description =
		"Brain Scan montre où les documents d'une entreprise se contredisent, empêche l'IA de répondre sur ce point, fait choisir la bonne valeur par un humain, puis répare ce qui en dépend.";
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="description" content={description} />
	<!-- What a shared link shows in a chat or on a social network. -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Brain Scan" />
	<meta property="og:title" content="Brain Scan : où votre entreprise se contredit" />
	<meta property="og:description" content={description} />
</svelte:head>

{@render children()}
