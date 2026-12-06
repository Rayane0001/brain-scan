<script lang="ts">
	import { l } from '#lib/traduire.ts';
	import { decouperCitations } from '#lib/citations.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.page} · Nordia</title></svelte:head>

<p class="fil"><a href={l('/nordia')}>Handbook</a> / {data.page}</p>
<h1>{data.page}</h1>
{#each data.sections as s (s.id)}
	<section id={s.ancre} aria-labelledby="t-{s.ancre}">
		<h2 id="t-{s.ancre}">{s.titre}</h2>
		<p>
			{#each decouperCitations(s.texte, s.citations) as m, i (i)}{#if m.cite}<mark>{m.texte}</mark>{:else}{m.texte}{/if}{/each}
		</p>
		<p class="meta">Version {s.commit}{#if s.citations.length}&nbsp;· <span class="surligne">surligné</span> : passage cité par Brain Scan{/if}</p>
	</section>
{/each}

<style>
	.fil {
		margin: 0 0 1rem;
		font-size: 0.85rem;
		color: #5f5b52;
	}
	.fil a {
		color: #0f4c5c;
	}
	h1 {
		margin: 0 0 2rem;
		font: 800 clamp(2rem, 5vw, 2.8rem) / 1.05 var(--police-titre);
	}
	section {
		scroll-margin-top: 1.5rem;
		padding: 1.25rem 1.25rem 1rem;
		margin: 0 -1.25rem 0.5rem;
		border: 1px solid transparent;
		border-radius: 0.4rem;
	}
	/* The section a source link points at. */
	section:target {
		border-color: #d9d4c7;
		background: #fff;
		box-shadow: 0 1px 0 #d9d4c7;
	}
	h2 {
		margin: 0 0 0.5rem;
		font: 600 1.3rem/1.2 var(--police-titre);
	}
	p {
		margin: 0 0 0.6rem;
	}
	mark,
	.surligne {
		padding: 0 0.15em;
		background: #ffe36b;
		color: inherit;
	}
	.meta {
		font-size: 0.8rem;
		color: #5f5b52;
	}
</style>
