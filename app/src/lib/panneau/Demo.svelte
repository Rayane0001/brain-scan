<script lang="ts">
	import { onMount } from 'svelte';
	import { enConflit } from '@brainscan/moteur/moteur.ts';
	import type { Session } from './session.svelte.ts';

	// Demo mode: the whole journey with one key, a caption per step. Made for a pitch without sound.
	let { session, onquitter }: { session: Session; onquitter: () => void } = $props();

	// svelte-ignore state_referenced_locally (the script is written once, from the data as published)
	const cible = session.donnees.faits.find(enConflit);
	if (!cible) throw new Error('Mode démo : aucun fait en conflit dans les données');
	const question = `${cible.sujet} ?`;
	const valeur = cible.enonces[0].valeur;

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
			texte: "On approuve : les pages sont corrigées, les personnes qui avaient reçu l'ancienne valeur sont prévenues.",
			action: () => session.toutApprouver(cible.id)
		},
		{
			temps: 'Réparer',
			texte: "La même question : l'assistant répond maintenant, avec sa source.",
			action: () => session.demander(question)
		}
	];

	let i = $state(0);
	const dernier = $derived(i === etapes.length - 1);

	async function aller(n: number) {
		i = n;
		await etapes[n].action();
	}
	const suivant = () => aller(dernier ? 0 : i + 1);

	function touche(e: KeyboardEvent) {
		// Typing a question must not drive the demo.
		if (e.target instanceof HTMLInputElement) return;
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			suivant();
		}
		if (e.key === 'Escape') onquitter();
	}

	onMount(() => {
		aller(0);
	});
</script>

<svelte:window onkeydown={touche} />

<div class="demo" role="region" aria-label="Mode démo">
	<p class="temps">{etapes[i].temps} <span>{i + 1} / {etapes.length}</span></p>
	<p class="texte" aria-live="polite">{etapes[i].texte}</p>
	<div>
		<button onclick={suivant}>{dernier ? 'Recommencer' : 'Suivant'} <kbd>→</kbd></button>
		<button class="discret" onclick={onquitter}>Quitter <kbd>Échap</kbd></button>
	</div>
</div>

<style>
	.demo {
		position: absolute;
		inset: auto 1rem 1rem;
		max-width: 44rem;
		margin: 0 auto;
		padding: 0.9rem 1.1rem 1rem;
		background: var(--fond);
		border-top: 4px solid var(--jaune);
		box-shadow: 0 0 0 1px var(--surface-2);
	}
	.temps {
		display: flex;
		justify-content: space-between;
		margin: 0;
		font: 700 0.75rem/1.2 ui-monospace, 'Cascadia Mono', Consolas, monospace;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--jaune);
	}
	.temps span {
		color: var(--creme);
	}
	.texte {
		margin: 0.4rem 0 0.8rem;
		font-size: clamp(1.05rem, 2.2vw, 1.5rem);
		font-weight: 600;
		line-height: 1.3;
	}
	div div {
		display: flex;
		gap: 0.5rem;
	}
	button {
		min-height: 2.75rem;
		padding: 0.5rem 0.9rem;
		font: 700 0.85rem/1.2 ui-monospace, 'Cascadia Mono', Consolas, monospace;
		color: var(--fond);
		background: var(--jaune);
		border: 0;
		cursor: pointer;
	}
	button.discret {
		color: var(--creme);
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	kbd {
		margin-left: 0.4em;
		font: inherit;
		opacity: 0.7;
	}
</style>
