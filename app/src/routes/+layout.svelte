<script lang="ts">
	// The brain's tokens bring the charter's faces, with JetBrains Mono in 400/600; the panel's figures use 700.
	// Latin subset only: a subset small enough to be inlined as a data: URL would be refused by the font-src policy.
	import '@fontsource/jetbrains-mono/latin-700.css';
	import '@brainscan/cerveau/tokens.css';
	import '#lib/ui.css';
	import { enAnglais } from '@brainscan/cerveau/langue.ts';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import { prefixe } from '#lib/langue.ts';
	import { chemin, en, t } from '#lib/traduire.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	enAnglais(en());

	const description = t(
		"Brain Scan montre où les documents d'une entreprise se contredisent, empêche l'IA de répondre sur ce point, fait choisir la bonne valeur par un humain, puis répare ce qui en dépend.",
		"Brain Scan shows where a company's documents contradict each other, stops the AI from answering on that point, has a human choose the right value, then repairs what depends on it."
	);
	// One address per language, each naming the other: a search engine shows the right one to each reader.
	const adresse = (anglais: boolean) => page.url.origin + prefixe(chemin(), anglais);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="description" content={description} />
	<!-- What a shared link shows in a chat or on a social network. -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Brain Scan" />
	<meta property="og:title" content={t('Brain Scan : où votre entreprise se contredit', 'Brain Scan: where your company contradicts itself')} />
	<meta property="og:locale" content={t('fr_FR', 'en_GB')} />
	<meta property="og:locale:alternate" content={t('en_GB', 'fr_FR')} />
	<link rel="canonical" href={adresse(en())} />
	<link rel="alternate" hreflang="fr" href={adresse(false)} />
	<link rel="alternate" hreflang="en" href={adresse(true)} />
	<link rel="alternate" hreflang="x-default" href={adresse(true)} />
	<meta property="og:description" content={description} />
</svelte:head>

{@render children()}
