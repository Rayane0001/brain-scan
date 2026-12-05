<script lang="ts">
	import type { EtatNoeud, PropsCerveau } from '@brainscan/moteur/types.ts';

	// Flat SVG brain: the placeholder today, the light fallback tomorrow. The 3D brain is a second
	// component with the same props, so the page switches from one to the other in one line.
	// `onlien` is not wired here.
	let { noeuds, liens, etats, selection, chemin, onde, onselect }: PropsCerveau = $props();

	const parId = $derived(new Map(noeuds.map((n) => [n.id, n])));
	const nomEtat: Record<EtatNoeud, string> = {
		neutre: '',
		accorde: 'accordé',
		conflit: 'en conflit',
		desynchronise: 'à réparer'
	};
</script>

<svg viewBox="-125 -125 250 250" role="group" aria-label="Cerveau de l'entreprise" data-onde={onde}>
	{#each liens as lien (lien.source + lien.cible)}
		{@const a = parId.get(lien.source)}
		{@const b = parId.get(lien.cible)}
		{#if a && b}
			<line
				x1={a.x}
				y1={-a.y}
				x2={b.x}
				y2={-b.y}
				class:propose={!lien.valide}
				class:parcouru={chemin.includes(a.id) && chemin.includes(b.id)}
			/>
		{/if}
	{/each}
	{#each noeuds as n (n.id)}
		{@const etat = etats[n.id] ?? 'neutre'}
		<g
			class="noeud {etat}"
			class:choisi={selection === n.id}
			class:parcouru={chemin.includes(n.id)}
			role="button"
			tabindex="0"
			aria-label="{n.libelle}{etat === 'neutre' ? '' : ` (${nomEtat[etat]})`}"
			aria-pressed={selection === n.id}
			onclick={() => onselect(n.id)}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					onselect(n.id);
				}
			}}
		>
			<!-- The state is never carried by colour alone: conflict adds a ring, out-of-sync a dashed outline. -->
			{#if etat === 'conflit'}<circle class="anneau" cx={n.x} cy={-n.y} r={n.type === 'fait' ? 12 : 8} />{/if}
			<circle class="corps" cx={n.x} cy={-n.y} r={n.type === 'fait' ? 7 : 4} />
			{#if n.type === 'fait'}<text x={n.x} y={-n.y - 11}>{n.libelle}</text>{/if}
		</g>
	{/each}
</svg>

<style>
	svg {
		width: 100%;
		height: 100%;
		display: block;
	}
	line {
		stroke: var(--surface-2);
		stroke-width: 0.6;
	}
	line.propose {
		stroke-dasharray: 2 2;
	}
	line.parcouru {
		stroke: var(--machine);
		stroke-width: 1.2;
	}
	.noeud {
		cursor: pointer;
		outline: none;
	}
	.corps {
		fill: var(--surface-2);
		stroke: var(--encre);
		stroke-width: 0.4;
	}
	.accorde .corps {
		fill: var(--accord);
	}
	.desynchronise .corps {
		fill: var(--reparer);
		stroke-dasharray: 1.5 1.5;
		stroke-width: 1;
	}
	.conflit .corps {
		fill: var(--conflit);
	}
	.anneau {
		fill: none;
		stroke: var(--conflit);
		stroke-width: 1;
	}
	.parcouru .corps {
		stroke: var(--machine);
		stroke-width: 1.5;
	}
	.choisi .corps,
	.noeud:focus-visible .corps {
		stroke: var(--encre);
		stroke-width: 2;
	}
	text {
		fill: var(--encre);
		font-size: 5px;
		text-anchor: middle;
		pointer-events: none;
	}
</style>
