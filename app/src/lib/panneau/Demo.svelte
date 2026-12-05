<script lang="ts">
	import { onMount } from 'svelte';
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import type { Session } from './session.svelte.ts';

	// Demo mode: the whole journey from the arrow keys, a caption per step. Made for a pitch without sound.
	let { session, onquitter }: { session: Session; onquitter: () => void } = $props();

	// svelte-ignore state_referenced_locally (the script is written once, from the data as published)
	const cible = session.donnees.faits.find(enConflit);
	if (!cible) throw new Error('Mode démo : aucun fait en conflit dans les données');
	const question = `${cible.sujet} ?`;
	const valeur = cible.enonces[0].valeur;

	const TEMPS = ['Voir', 'Trancher', 'Réparer'];
	const etapes = [
		{
			temps: 'Voir',
			texte: "Toute la documentation d'une entreprise : chaque point est une information, chaque trait un lien.",
			action: () => session.remettreAZero()
		},
		{
			temps: 'Voir',
			texte: 'Le scan allume en rouge les faits que deux pages énoncent avec deux valeurs différentes.',
			action: () => session.scanner()
		},
		{
			temps: 'Trancher',
			texte: "On pose la question à l'assistant. Il refuse de répondre : les pages se contredisent.",
			action: () => session.demander(question)
		},
		{
			temps: 'Trancher',
			texte: `Un humain choisit la valeur en vigueur : ${valeur} ${cible.unite}. Tout ce qui porte encore l'ancienne apparaît.`,
			action: () => session.trancher(cible.id, valeur)
		},
		{
			temps: 'Réparer',
			texte: "On approuve les corrections des pages, puis on simule l’envoi aux personnes concernées.",
			action: () => {
				session.toutApprouver(cible.id);
				session.envoyerTout(cible.id);
			}
		},
		{
			temps: 'Réparer',
			texte: "La même question : l'assistant répond maintenant, avec sa source.",
			action: () => session.demander(question)
		}
	];

	let i = $state(0);
	let lecture = $state(false);
	const dernier = $derived(i === etapes.length - 1);

	// Every step builds on the ones before, and the first one resets: any step is reached by replaying from the start.
	async function aller(n: number) {
		if (lecture) return;
		lecture = true;
		try {
			for (let k = n > i ? i + 1 : 0; k <= n; k++) await etapes[k].action();
			i = n;
		} finally {
			lecture = false;
		}
	}
	const suivant = () => aller(dernier ? 0 : i + 1);
	const precedent = () => i > 0 && aller(i - 1);

	function touche(e: KeyboardEvent) {
		// Typing a question or choosing in a list must not drive the demo.
		if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			suivant();
		}
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			precedent();
		}
		if (e.key === 'Escape') onquitter();
	}

	onMount(() => {
		aller(0);
	});
</script>

<svelte:window onkeydown={touche} />

<div class="demo ui" role="region" aria-label="Mode démo">
	<p class="temps">
		{#each TEMPS as temps (temps)}
			<span aria-current={temps === etapes[i].temps ? 'step' : undefined}>{temps}</span>
		{/each}
		<span class="compte">{i + 1} / {etapes.length}</span>
	</p>
	<p class="texte" aria-live="polite">{etapes[i].texte}</p>
	<div class="actions">
		<button onclick={suivant}>{dernier ? 'Recommencer' : 'Suivant'} <kbd>→</kbd></button>
		<button class="discret" disabled={i === 0} onclick={precedent}>Précédent <kbd>←</kbd></button>
		<button class="discret quitter" onclick={onquitter}>Quitter <kbd>Échap</kbd></button>
	</div>
</div>

<style>
	.demo {
		position: absolute;
		inset: auto 1rem 1rem;
		max-width: 44rem;
		margin: 0 auto;
		padding: 0.8rem 1.1rem 1rem;
		background: var(--fond);
		border-top: 4px solid var(--jaune);
		box-shadow: 0 0 0 1px var(--surface-2);
	}
	.temps {
		display: flex;
		gap: 1.1rem;
		margin: 0;
		font: 700 0.75rem/1.2 var(--mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--discret);
	}
	.temps [aria-current] {
		color: var(--jaune);
	}
	.compte {
		margin-left: auto;
		letter-spacing: 0.04em;
		color: var(--creme);
	}
	.texte {
		margin: 0.45rem 0 0.8rem;
		font-size: clamp(1.05rem, 2.2vw, 1.5rem);
		font-weight: 600;
		line-height: 1.3;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.quitter {
		margin-left: auto;
	}
	@media (max-width: 760px) {
		.demo {
			inset: auto 0.5rem 0.5rem;
			padding: 0.6rem 0.75rem 0.7rem;
		}
		.texte {
			margin: 0.3rem 0 0.55rem;
			font-size: 0.95rem;
		}
		kbd {
			display: none;
		}
	}
</style>
