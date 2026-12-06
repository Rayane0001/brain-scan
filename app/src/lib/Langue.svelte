<script lang="ts">
	import { page } from '$app/state';
	import { prefixe } from './langue.ts';
	import { chemin, en } from './traduire.ts';

	// Two real links: the other language is one click away on any page, at the same place, with the same parameters.
	// A full reload on purpose: every text chosen when a component started is chosen again.
	const vers = (anglais: boolean) => prefixe(chemin(), anglais) + page.url.search;
</script>

<nav class="langue" aria-label={en() ? 'Language' : 'Langue'}>
	<a href={vers(true)} hreflang="en" lang="en" aria-label="EN, English" aria-current={en() ? 'true' : undefined} data-sveltekit-reload>EN</a>
	<a href={vers(false)} hreflang="fr" lang="fr" aria-label="FR, français" aria-current={en() ? undefined : 'true'} data-sveltekit-reload>FR</a>
</nav>

<style>
	/* Drawn from the text colour around it: the same switch sits on the dark app and on Nordia's own pages. */
	.langue {
		display: inline-flex;
		flex: none;
		border: 1px solid color-mix(in oklab, currentColor 30%, transparent);
		border-radius: var(--rayon, 0.25rem);
		overflow: hidden;
	}
	a {
		display: grid;
		place-items: center;
		min-width: 2.25rem;
		min-height: 2rem;
		color: inherit;
		font: 600 0.75rem/1 var(--police-code, monospace);
		letter-spacing: 0.06em;
		text-decoration: none;
		opacity: 0.65;
	}
	a[aria-current] {
		background: color-mix(in oklab, currentColor 18%, transparent);
		opacity: 1;
	}
	@media (hover: hover) {
		a:hover {
			opacity: 1;
		}
	}
	@media (pointer: coarse) {
		a {
			min-width: 2.75rem;
			min-height: 2.75rem;
		}
	}
</style>
