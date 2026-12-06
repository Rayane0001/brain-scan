<script lang="ts">
	import Langue from '#lib/Langue.svelte';
	import { l, t } from '#lib/traduire.ts';
	import type { LayoutProps } from './$types';

	// Nordia's own intranet, on purpose nothing like Brain Scan: this is the customer's documentation, as written.
	let { children }: LayoutProps = $props();
</script>

<div class="intranet">
	<header>
		<a class="logo" href={l('/nordia')}>Nordia <span>Handbook</span></a>
		<p>{t('Entreprise fictive : ces pages servent à la démonstration de Brain Scan.', 'Fictional company: these pages are there for the Brain Scan demonstration.')}</p>
		<Langue />
		<a class="retour" href={l('/scan')}>← {t('Retour au cerveau', 'Back to the brain')}</a>
	</header>
	<main>
		{@render children()}
	</main>
</div>

<style>
	.intranet {
		--papier: #f7f5ef;
		--encre: #1d1c1a;
		--trait: #d9d4c7;
		--attenue: #5f5b52;
		min-height: 100dvh;
		background: var(--papier);
		color: var(--encre);
		color-scheme: light;
		font: 400 1rem/1.65 system-ui, sans-serif;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.4rem 1.5rem;
		padding: 1rem clamp(1rem, 4vw, 3rem);
		border-bottom: 1px solid var(--trait);
		background: #fff;
	}
	.logo {
		font: 800 1.2rem/1 var(--police-titre);
		color: #0f4c5c;
		text-decoration: none;
	}
	.logo span {
		font-weight: 600;
		color: var(--attenue);
	}
	header p {
		flex: 1;
		margin: 0;
		font-size: 0.85rem;
		color: var(--attenue);
	}
	.retour {
		font-size: 0.85rem;
		color: var(--encre);
	}
	main {
		max-width: 46rem;
		margin: 0 auto;
		padding: clamp(1.5rem, 5vw, 3.5rem) clamp(1rem, 4vw, 2rem) 6rem;
	}
	.intranet :global(:focus-visible) {
		outline-color: #0f4c5c;
	}
</style>
