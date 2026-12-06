<script lang="ts">
	import { l } from '#lib/traduire.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Handbook · Nordia</title></svelte:head>

<h1>Handbook</h1>
<p class="chapo">Les {data.pages.length} documents lus par Brain Scan.</p>
<ul>
	{#each data.pages as p (p.url)}
		<li><a href={l(p.url)}>{p.nom}</a></li>
	{/each}
</ul>

<style>
	h1 {
		margin: 0 0 0.3rem;
		font: 800 clamp(2rem, 5vw, 2.8rem) / 1.05 var(--police-titre);
	}
	.chapo {
		margin: 0 0 2rem;
		color: #5f5b52;
	}
	ul {
		columns: 2 14rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		padding: 0.35rem 0;
		break-inside: avoid;
	}
	a {
		color: #0f4c5c;
	}
</style>
