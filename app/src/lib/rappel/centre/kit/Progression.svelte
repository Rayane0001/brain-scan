<script lang="ts">
	// A bar that also says its numbers in words.
	let { valeur, max, libelle }: { valeur: number; max: number; libelle: string } = $props();
	const part = $derived(max > 0 ? Math.min(1, valeur / max) : 0);
</script>

<div class="progression">
	<div class="tete"><span>{libelle}</span><b>{valeur.toLocaleString('fr-FR')} / {max.toLocaleString('fr-FR')}</b></div>
	<div class="piste" role="progressbar" aria-label={libelle} aria-valuemin={0} aria-valuemax={max} aria-valuenow={valeur}>
		<div class="plein" style:width="{part * 100}%"></div>
	</div>
</div>

<style>
	.tete { display: flex; justify-content: space-between; gap: 1rem; font-size: 0.85rem; margin-bottom: 0.3rem; }
	.tete b { font: 600 0.8rem var(--police-code); }
	.piste { height: 0.45rem; background: var(--surface-2); border-radius: 999px; overflow: hidden; }
	.plein { height: 100%; background: var(--encre); border-radius: inherit; transition: width 0.3s; }
</style>
