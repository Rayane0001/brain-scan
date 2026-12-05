<script lang="ts">
	import type { Fournisseur } from './client.ts';

	let { mode, fournisseur = null, cache = false }: {
		mode: 'ia' | 'secours' | 'injecte'; fournisseur?: Fournisseur; cache?: boolean;
	} = $props();
	const libelles = { ia: 'Rédigé par l’IA', secours: 'Version déterministe', injecte: 'Sortie injectée · mode avancé' };
</script>

<!-- Three looks that never blur: who wrote this text decides how much a human must check it. -->
<span class="mode {mode}" data-testid="mode-ia" data-mode={mode}>
	{libelles[mode]}{#if mode === 'ia' && fournisseur}<span class="modele"> · {fournisseur.modele}</span>{/if}{#if cache}<span class="modele"> · en cache</span>{/if}
</span>

<style>
	.mode {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		padding: 0.2em 0.65em;
		border-radius: 999px;
		font: 600 0.72rem/1.4 var(--police-code);
		letter-spacing: 0.02em;
		border: 1px solid currentColor;
	}
	.ia { color: var(--machine); background: color-mix(in oklch, var(--machine) 12%, transparent); }
	.secours { color: var(--neutre); }
	.injecte { color: var(--reparer); border-style: dashed; }
	.modele { font-weight: 400; opacity: 0.85; }
</style>
