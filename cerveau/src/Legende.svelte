<script lang="ts">
	import Forme from './Forme.svelte';
	import { traducteur } from './langue.ts';

	// Legend in four words, and a native popover that says what each state means for the user.
	// The wording follows the engine's rules (moteur/src/moteur.ts: enConflit, etatFait).
	const id = $props.id();
	const tr = traducteur();
</script>

<div class="legende">
	<ul aria-label={tr('Légende', 'Legend')}>
		<li><Forme etat="accorde" />{tr('accordé', 'settled')}</li>
		<li><Forme etat="conflit" />{tr('en conflit', 'in conflict')}</li>
		<li><Forme etat="desynchronise" />{tr('à réparer', 'to repair')}</li>
		<li><Forme etat="choisi" />{tr('sélectionné', 'selected')}</li>
	</ul>
	<button class="aide" popovertarget="aide-{id}" aria-label={tr('Que veulent dire ces états ?', 'What do these states mean?')}>
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /><path d="M8 7v4.5M8 4.6v.1" /></svg>
	</button>
</div>

<div id="aide-{id}" popover class="explications">
	<h2>{tr('Lire le cerveau', 'Reading the brain')}</h2>
	<dl>
		<dt><Forme etat="accorde" />{tr('Accordé', 'Settled')}</dt>
		<dd>{tr("Toutes les pages qui citent ce fait donnent la même valeur. L'assistant peut répondre.", 'Every page that states this fact gives the same value. The assistant can answer.')}</dd>
		<dt><Forme etat="conflit" />{tr('En conflit', 'In conflict')}</dt>
		<dd>{tr("Deux pages donnent deux valeurs différentes. L'assistant refuse de répondre tant qu'un humain n'a pas choisi la bonne valeur.", 'Two pages give two different values. The assistant refuses to answer until a human has chosen the right one.')}</dd>
		<dt><Forme etat="desynchronise" />{tr('À réparer', 'To repair')}</dt>
		<dd>{tr("Un humain a choisi la bonne valeur, mais une page ou une réponse déjà envoyée porte encore l'ancienne valeur.", 'A human has chosen the right value, but a page or an answer already sent still carries the old one.')}</dd>
		<dt><Forme etat="neutre" />{tr('Autre', 'Other')}</dt>
		<dd>{tr('Une équipe, un outil ou un processus : rien à vérifier.', 'A team, a tool or a process: nothing to check.')}</dd>
		<dt><Forme etat="choisi" />{tr('Sélectionné', 'Selected')}</dt>
		<dd>{tr('Le nœud ouvert dans le panneau.', 'The node open in the panel.')}</dd>
	</dl>
	<dl class="traits">
		<dt><svg viewBox="0 0 24 4" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" /></svg>{tr('Trait plein', 'Solid line')}</dt>
		<dd>{tr('Une relation validée entre deux nœuds.', 'An approved relation between two nodes.')}</dd>
		<dt><svg viewBox="0 0 24 4" aria-hidden="true"><line class="propose" x1="0" y1="2" x2="24" y2="2" /></svg>{tr('Pointillés', 'Dotted line')}</dt>
		<dd>{tr("Une relation proposée par l'IA, pas encore validée par un humain.", 'A relation proposed by the AI, not yet approved by a human.')}</dd>
		<dt><svg viewBox="0 0 24 4" aria-hidden="true"><line class="influx" x1="0" y1="2" x2="24" y2="2" /></svg>{tr('Trait lavande', 'Lavender line')}</dt>
		<dd>{tr('Les pages parcourues par la dernière recherche pour trouver la réponse.', 'The pages the last search went through to find the answer.')}</dd>
	</dl>
	<button class="fermer" popovertarget="aide-{id}" popovertargetaction="hide">{tr('Fermer', 'Close')}</button>
</div>

<style>
	.legende {
		position: absolute;
		left: 0.8rem;
		bottom: 0.6rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.72rem;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.9rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li,
	dt {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.aide {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		border: 1px solid var(--surface-2);
		border-radius: 50%;
		background: var(--surface);
		color: var(--encre);
		cursor: pointer;
		anchor-name: --aide-etats;
	}
	.aide:hover,
	.aide:focus-visible {
		border-color: var(--accord);
		color: var(--accord);
	}
	svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.aide svg {
		width: 1rem;
		height: 1rem;
	}

	/* Anchored above the info button; browsers without anchor positioning centre it, which still works. */
	.explications {
		position-anchor: --aide-etats;
		inset: auto auto anchor(top) anchor(left);
		margin: 0 0 0.6rem;
		width: min(26rem, calc(100vw - 1.6rem));
		max-height: 70vh;
		overflow-y: auto;
		padding: 1rem 1.1rem;
		border: 1px solid var(--surface-2);
		background: var(--surface);
		color: var(--encre);
		font: 400 0.8rem/1.45 var(--police-texte);
	}
	h2 {
		margin: 0 0 0.7rem;
		font: 800 1.1rem/1.1 var(--police-titre);
		letter-spacing: 0.01em;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.55rem 0.9rem;
		margin: 0;
	}
	dt {
		font-weight: 600;
	}
	dd {
		margin: 0;
		color: color-mix(in srgb, var(--encre) 78%, var(--surface));
	}
	.traits {
		margin-top: 1rem;
		padding-top: 0.9rem;
		border-top: 1px solid var(--surface-2);
	}
	.traits svg {
		width: 1.5rem;
		height: 0.25rem;
		overflow: visible;
	}
	.traits line {
		stroke: var(--encre);
		opacity: 0.6;
	}
	.traits .propose {
		stroke-dasharray: 3 3;
	}
	.traits .influx {
		stroke: var(--machine);
		opacity: 1;
		stroke-width: 2;
	}
	.fermer {
		margin-top: 1rem;
		padding: 0.4rem 0.8rem;
		border: 1px solid var(--surface-2);
		background: none;
		color: var(--encre);
		font: 600 0.72rem var(--police-texte);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.fermer:hover,
	.fermer:focus-visible {
		border-color: var(--accord);
	}

	@media (max-width: 760px) {
		.legende {
			font-size: 0.65rem;
		}
		.explications {
			inset: auto 0.8rem anchor(top) 0.8rem;
			width: auto;
		}
		dl {
			grid-template-columns: 1fr;
			gap: 0.2rem;
		}
		dd {
			margin-bottom: 0.5rem;
		}
	}
</style>
