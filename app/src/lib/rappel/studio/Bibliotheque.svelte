<script lang="ts">
	import { BIBLIOTHEQUE, type ModeleScenario } from '@brainscan/moteur/rappel/index.ts';

	let { actif, onchoisir }: { actif: string; onchoisir: (modele: ModeleScenario) => void } = $props();
</script>

<ol class="bibliotheque" aria-label="Bibliothèque de scénarios">
	{#each BIBLIOTHEQUE as modele, i (modele.id)}
		<li>
			<button class="cas" aria-pressed={actif === modele.id} onclick={() => onchoisir(modele)}>
				<span class="rang">{String(i + 1).padStart(2, '0')}</span>
				<span class="texte"><b>{modele.titre}</b><span>{modele.resume}</span></span>
			</button>
		</li>
	{/each}
</ol>

<style>
	.bibliotheque { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 0.45rem; margin: 0; padding: 0; list-style: none; }
	.cas {
		width: 100%; height: 100%; display: grid; grid-template-columns: 2rem 1fr; align-items: start;
		gap: 0.6rem; padding: 0.8rem; text-align: left; color: var(--encre); background: var(--fond);
		border-radius: 0; box-shadow: inset 0 0 0 1px var(--surface-2);
	}
	.cas[aria-pressed='true'] { box-shadow: inset 0 0 0 2px var(--encre); }
	.rang { font: 600 0.72rem var(--police-code); color: var(--machine); }
	.texte { display: grid; gap: 0.25rem; }
	.texte span { font-size: 0.82rem; line-height: 1.4; color: var(--discret); }
</style>
