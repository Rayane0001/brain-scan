<script lang="ts">
	import { browser } from '$app/env';
	import { t } from '#lib/traduire.ts';

	// The film under the hero, in the browser's own player: play and pause, timeline, volume, full screen, keyboard.
	// Nothing of it loads before the visitor asks: the poster weighs 22 kB, the film 8 MB. Each language has its own cut.
	let video = $state<HTMLVideoElement>();
	let lance = $state(false);
</script>

<section class="film borne" aria-label={t('Le film', 'The film')}>
	<div class="cadre">
		<!-- svelte-ignore a11y_media_has_caption (every sentence of the film is written on screen) -->
		<video
			bind:this={video}
			src={t('/film/brain-scan.mp4', '/film/brain-scan-en.mp4')}
			poster={t('/film/brain-scan.webp', '/film/brain-scan-en.webp')}
			preload="none"
			playsinline
			controls
			controlslist="nodownload"
			onplay={() => (lance = true)}
			onended={() => (lance = false)}
		></video>
		<!-- The large button a visitor expects on a film that has not started; the player's bar does the rest. -->
		{#if browser && !lance}
			<button class="lire" aria-label={t('Lire le film (58 secondes)', 'Play the film (58 seconds)')} onclick={() => void video?.play()}><i aria-hidden="true"></i></button>
		{/if}
	</div>
</section>

<style>
	.film {
		padding-bottom: var(--s-3xl);
	}
	.cadre {
		position: relative;
		max-width: 72rem;
		margin-inline: auto;
	}
	video {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.lire {
		position: absolute;
		inset: 0;
		width: clamp(3.5rem, 8vw, 5.5rem);
		height: clamp(3.5rem, 8vw, 5.5rem);
		min-height: 0;
		margin: auto;
		padding: 0;
		border-radius: 50%;
		box-shadow: 0 0 0 0.5rem color-mix(in oklab, var(--fond) 55%, transparent);
	}
	/* A play triangle drawn from borders, nudged right so it looks centred in the disc. */
	.lire i {
		margin-left: 12%;
		border-block: clamp(0.55rem, 1.3vw, 0.9rem) solid transparent;
		border-left: clamp(0.9rem, 2.1vw, 1.45rem) solid currentColor;
	}
	@media (max-width: 60rem) {
		.film {
			padding-bottom: var(--s-2xl);
		}
	}
</style>
