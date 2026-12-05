<script lang="ts">
	import type { Snippet } from 'svelte';

	// Empty, loading and error states share one shape: what is going on, and what to do next.
	let { genre, titre, children }: { genre: 'vide' | 'chargement' | 'erreur'; titre: string; children?: Snippet } = $props();
</script>

<div class="etat {genre}" role={genre === 'erreur' ? 'alert' : 'status'} aria-busy={genre === 'chargement'}>
	<span class="icone" aria-hidden="true">{genre === 'erreur' ? '▲' : genre === 'chargement' ? '' : '○'}</span>
	<div>
		<p class="titre">{titre}</p>
		{@render children?.()}
	</div>
</div>

<style>
	.etat {
		display: flex;
		gap: 0.9rem;
		align-items: flex-start;
		margin: 0;
		padding: 1.1rem 1.2rem;
		background: var(--surface);
		border: 1px dashed var(--surface-2);
		box-shadow: none;
	}
	.erreur { border: 1px solid var(--conflit); background: color-mix(in srgb, var(--conflit) 10%, var(--surface)); }
	.icone { font-size: 1.2rem; line-height: 1.4; color: var(--neutre); }
	.erreur .icone { color: var(--conflit); }
	.chargement .icone {
		width: 1rem;
		height: 1rem;
		margin-top: 0.2rem;
		border: 2px solid var(--surface-2);
		border-top-color: var(--machine);
		border-radius: 50%;
		animation: tourne 0.8s linear infinite;
	}
	.titre { margin: 0 0 0.3rem; font-weight: 600; }
	@keyframes tourne { to { rotate: 1turn; } }
	@media (prefers-reduced-motion: reduce) { .chargement .icone { animation: none; } }
</style>
