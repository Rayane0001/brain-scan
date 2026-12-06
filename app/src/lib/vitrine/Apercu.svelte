<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { parcours } from '#lib/panneau/parcours.svelte.ts';
	import type { Session } from '#lib/panneau/session.svelte.ts';
	import { l, t } from '#lib/traduire.ts';

	// The product at a glance: the real brain plays the six demo steps by itself, with the product's three counters.
	let { session, journee }: { session: Session; journee: ReturnType<typeof parcours> } = $props();

	// svelte-ignore state_referenced_locally (the script is written once, from the data as published)
	const { etapes } = journee;
	const i = $derived(journee.i);
	// The journey's direction, left to right: what disagrees, what a human decided, what is settled.
	const compteurs = $derived([
		{ etat: 'conflit', n: session.compteurs.enConflit, nom: t('en conflit', 'in conflict') },
		{ etat: 'desynchronise', n: session.compteurs.desynchronises, nom: t('à réparer', 'to repair') },
		{ etat: 'accorde', n: session.compteurs.accordes, nom: t(session.compteurs.accordes > 1 ? 'accordés' : 'accordé', 'settled') }
	] as const);

	// It plays while it is on screen, and stops for good once the visitor takes a step in hand.
	let enVue = $state(false);
	let enMain = $state(false);
	const PAUSE = 3800;
	const suivre = (el: HTMLElement) => {
		void journee.aller(0);
		const io = new IntersectionObserver(([e]) => (enVue = e.isIntersecting), { threshold: 0.5 });
		io.observe(el);
		return () => io.disconnect();
	};
	$effect(() => {
		if (!enVue || enMain || prefersReducedMotion.current) return;
		const id = setInterval(() => void journee.aller((journee.i + 1) % etapes.length), PAUSE);
		return () => clearInterval(id);
	});

	function prendre(k: number) {
		enMain = true;
		void journee.aller(k);
	}
</script>

<section class="apercu borne" aria-labelledby="t-apercu" {@attach suivre}>
	<div class="tete">
		<h2 id="t-apercu">{t('Le produit, en direct.', 'The product, live.')}</h2>
		<a class="bouton discret" href={l('/scan?demo')}>{t('Ouvrir la démo complète', 'Open the full demo')}</a>
	</div>
	<div class="cadre">
		<div class="ecran">
			<Cerveau
				noeuds={session.noeuds}
				liens={session.liens}
				etats={session.etats}
				selection={session.selection}
				chemin={session.chemin}
				onde={session.onde}
				onselect={session.selectionner}
				halo
				differe
			/>
		</div>

		<div class="cote">
			<ul class="compteurs" data-testid="etats">
				{#each compteurs as { etat, n, nom } (etat)}
					<li class={etat}>
						<b>{n}</b>
						<span><Forme {etat} /> {nom}</span>
					</li>
				{/each}
			</ul>
			<p class="legende" aria-live={enMain ? 'polite' : 'off'}>{etapes[i].texte.replaceAll(' :', '\u00a0:')}</p>
		</div>

		<ol class="fil" aria-label={t('Les six étapes', 'The six steps')}>
			{#each etapes as etape, k (etape.temps)}
				<li>
					<button class={{ fait: k <= i }} aria-current={k === i ? 'step' : undefined} onclick={() => prendre(k)}>{etape.nom}</button>
				</li>
			{/each}
		</ol>
	</div>
</section>

<style>
	.apercu {
		display: grid;
		gap: var(--s-xl);
		padding-block: var(--s-3xl);
		border-top: var(--trait);
	}
	.tete {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: var(--s-md);
	}
	.cadre {
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		overflow: hidden;
		background: color-mix(in oklab, var(--surface) 82%, transparent);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.ecran {
		position: relative;
		height: clamp(21rem, 58vh, 34rem);
	}
	/* Its controls and captions belong to the app; here the counters and the caption do the talking. */
	.ecran :global(:is(.outils, .legende, .consigne)) {
		display: none;
	}
	/* No WebGL: the brain's list fallback would read as broken; the counters and the caption carry the preview. */
	.cadre:has(:global(.erreur)) {
		grid-template-columns: minmax(0, 1fr);
	}
	.cadre:has(:global(.erreur)) .ecran {
		display: none;
	}

	.cote {
		display: grid;
		align-content: center;
		gap: var(--s-xl);
		padding: var(--s-xl) var(--s-lg);
		border-left: var(--trait);
	}
	/* The brand's spectrum, with a number under each of its three states. */
	.compteurs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--s-sm);
		margin: 0;
		padding: var(--s-md) 0 0;
		list-style: none;
		border-top: 3px solid;
		border-image: var(--spectre) 1;
	}
	.compteurs li {
		display: grid;
		gap: 0.35rem;
	}
	.compteurs b {
		font: 700 clamp(2.4rem, 4.4vw, 3.75rem) / 1 var(--police-code);
		font-variant-numeric: tabular-nums;
	}
	.compteurs span {
		font: 600 0.72rem/1.3 var(--police-code);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.conflit {
		color: var(--conflit);
	}
	.desynchronise {
		color: var(--reparer);
	}
	.accorde {
		color: var(--accord);
	}
	/* Four lines kept free: the frame does not jump when a longer caption comes. */
	.legende {
		min-height: 5.6em;
		font-size: clamp(1.1rem, 1.7vw, 1.5rem);
		font-weight: 600;
		line-height: 1.4;
		text-wrap: balance;
	}

	.fil {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: var(--trait);
	}
	.fil button {
		width: 100%;
		min-height: 3.25rem;
		padding: 0 var(--s-sm);
		font: 600 0.8rem/1.2 var(--police-code);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-align: left;
		color: var(--discret);
		background: none;
		border: 0;
		border-top: 3px solid transparent;
		border-radius: 0;
		cursor: pointer;
	}
	.fil button.fait {
		border-top-color: var(--accord);
	}
	.fil button[aria-current] {
		color: var(--encre);
	}
	.fil button:focus-visible {
		outline-offset: -3px;
	}
	@media (hover: hover) {
		.fil button:hover {
			color: var(--accord);
			background: none;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.fil button {
			transition:
				color 0.2s,
				border-color 0.3s;
		}
	}

	@media (max-width: 60rem) {
		.apercu {
			gap: var(--s-lg);
			padding-block: var(--s-2xl);
		}
		.cadre {
			grid-template-columns: minmax(0, 1fr);
		}
		.ecran {
			height: 38svh;
		}
		.cote {
			gap: var(--s-lg);
			padding: var(--s-lg) var(--s-md);
			border-left: 0;
			border-top: var(--trait);
		}
		.compteurs span {
			font-size: 0.66rem;
			letter-spacing: 0.02em;
			white-space: nowrap;
		}
		.legende {
			min-height: 7em;
		}
		.fil {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.fil button {
			min-height: 2.75rem;
		}
	}
</style>
