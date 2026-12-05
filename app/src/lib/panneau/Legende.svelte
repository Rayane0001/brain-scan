<script lang="ts">
	// How to read the brain. The colours are the shared palette, so this holds for the flat brain and the 3D one.
	let { recherche }: { recherche: boolean } = $props();
</script>

<aside class="ui" aria-label="Légende du cerveau">
	<p>Chaque point est une information de l'entreprise. Choisissez-en un.</p>
	<ul>
		<li><i class="conflit"></i> Des pages se contredisent</li>
		<li><i class="desynchronise"></i> Tranché, reste à réparer</li>
		<li><i class="accorde"></i> Les pages sont d'accord</li>
		<li><i></i> Équipe, outil ou processus</li>
		{#if recherche}<li><i class="influx"></i> Chemin de la dernière question</li>{/if}
	</ul>
</aside>

<style>
	/* A thin strip along the bottom edge: the brain keeps the room, and stays clickable under the text. */
	aside {
		position: absolute;
		inset: auto 1rem 0.7rem;
		font-size: 0.85rem;
		line-height: 1.35;
		color: var(--discret);
		pointer-events: none;
	}
	p {
		margin: 0 0 0.3rem;
		color: var(--creme);
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1.2rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	i {
		flex: none;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: var(--surface-2);
		box-shadow: inset 0 0 0 1px var(--discret);
	}
	.conflit {
		background: var(--rouge);
		/* The ring the brain draws around a conflict. */
		box-shadow:
			0 0 0 2px var(--fond),
			0 0 0 3px var(--rouge);
	}
	.desynchronise {
		background: var(--orange);
		box-shadow: none;
	}
	.accorde {
		background: var(--jaune);
		box-shadow: none;
	}
	.influx {
		background: var(--fond);
		box-shadow: inset 0 0 0 2px var(--influx);
	}
	/* Small screen: the brain is short, and the counters right under it carry the same three words. */
	@media (max-width: 760px) {
		aside {
			display: none;
		}
	}
</style>
