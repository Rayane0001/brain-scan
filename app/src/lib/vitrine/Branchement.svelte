<script lang="ts">
	import Forme from '@brainscan/cerveau/Forme.svelte';

	// What plugging an AI into Brain Scan changes, shown as the conversation a colleague would have with it.
	// The code version of this lives on /connecter, for those who will wire it.
	type Props = { question: string; reponse: string; source: { url: string; page: string }; pages: number };
	let { question, reponse, source, pages }: Props = $props();
	let conflit = $state(false);
</script>

<section class="branchement borne" aria-labelledby="t-api">
	<div class="texte">
		<h2 id="t-api">Se branche sur les IA que vous avez déjà.</h2>
		<p>Avant de répondre, votre assistant demande à Brain Scan.</p>
		<a class="bouton discret" href="/connecter">Connecter une IA</a>
	</div>

	<div class="visuel">
		<div class="bascule" role="group" aria-label="L’état de vos pages">
			<button class="discret" aria-pressed={!conflit} onclick={() => (conflit = false)}>Vos pages sont d’accord</button>
			<button class="discret" aria-pressed={conflit} onclick={() => (conflit = true)}>Elles se contredisent</button>
		</div>
		<div class="echange">
			<p class="bulle moi">{question}</p>
			<p class="relais"><span>Votre assistant demande à <b>Brain Scan</b></span></p>
			<div class={['bulle', 'ia', { conflit }]} aria-live="polite">
				{#if conflit}
					<p class="dit"><Forme etat="conflit" /> Je ne réponds pas : ces pages se contredisent.</p>
					<p class="source">{pages} pages en désaccord, un humain doit choisir.</p>
				{:else}
					<p class="dit valeur">{reponse}</p>
					<p class="source"><Forme etat="accorde" /> Source : <a href={source.url}>{source.page}</a></p>
				{/if}
			</div>
		</div>
	</div>
</section>

<style>
	.branchement {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--s-2xl);
		align-items: center;
		padding-block: var(--s-3xl);
		border-top: var(--trait);
	}
	.texte {
		display: grid;
		justify-items: start;
		gap: var(--s-lg);
	}
	.texte p {
		font-size: 1.15rem;
	}
	.visuel {
		display: grid;
		gap: var(--s-md);
		min-width: 0;
	}
	.bascule {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-xs);
	}

	.echange {
		display: grid;
		gap: var(--s-md);
		padding: var(--s-lg);
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.bulle {
		max-width: min(100%, 30rem);
		padding: var(--s-sm) var(--s-md);
		border-radius: var(--rayon);
	}
	.moi {
		justify-self: end;
		background: var(--surface-2);
	}
	.ia {
		display: grid;
		gap: var(--s-xs);
		justify-self: start;
		/* Both answers hold in the same box: the frame does not jump when the visitor switches. */
		min-height: 6.5rem;
		align-content: center;
		border: 1px solid var(--accord);
	}
	.ia.conflit {
		border-color: var(--conflit);
	}
	.dit {
		font-weight: 600;
		font-size: 1.1rem;
	}
	.valeur {
		font: 700 clamp(2rem, 4vw, 3rem) / 1 var(--police-titre);
		letter-spacing: -0.04em;
		color: var(--accord);
	}
	.source {
		font-size: 0.9rem;
		color: var(--discret);
	}
	/* The hop the visitor never sees: a line through the conversation, named. */
	.relais {
		display: flex;
		align-items: center;
		gap: var(--s-sm);
		max-width: none;
		font: 600 0.72rem/1.3 var(--police-code);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--discret);
	}
	.relais::before,
	.relais::after {
		content: '';
		flex: 1;
		border-top: var(--trait);
	}
	.relais b {
		color: var(--accord);
	}

	@media (max-width: 60rem) {
		.branchement {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--s-xl);
			padding-block: var(--s-2xl);
		}
		.echange {
			padding: var(--s-md);
		}
	}
</style>
