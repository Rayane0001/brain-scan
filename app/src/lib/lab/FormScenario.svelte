<script lang="ts">
	import type { Lab } from './lab.svelte.ts';

	// The full data contract, folded by default: most runs only need the case picked above.
	let { lab }: { lab: Lab } = $props();
	const f = $derived(lab.form);
</script>

<div class="form">
	<fieldset class="champs">
		<legend>Le fait</legend>
		<label>Sujet <input bind:value={f.sujet} /></label>
		<label>Unité <input bind:value={f.unite} /></label>
		<label>Valeur d’origine <input bind:value={f.originale} /></label>
		<label>Valeur décidée <input bind:value={f.corrigee} /></label>
	</fieldset>

	<fieldset class="champs">
		<legend>La décision</legend>
		<label>Nature
			<select bind:value={f.nature}>
				<option value="correction">Correction : la valeur décidée a toujours été vraie</option>
				<option value="changement">Changement : la règle change à une date</option>
			</select>
		</label>
		<label>Décidée le <input type="date" bind:value={f.decideLe} /></label>
		{#if f.nature === 'changement'}
			<label>En vigueur le <input type="date" bind:value={f.effetLe} disabled={f.effetManquant} /></label>
			<label class="case"><input type="checkbox" bind:checked={f.effetManquant} /> Date d’effet inconnue</label>
			<label class="case"><input type="checkbox" bind:checked={f.preuvePrecedente} /> Preuve de l’ancienne valeur</label>
		{/if}
		<label class="case"><input type="checkbox" bind:checked={f.sectionInconnue} /> Une source pointe vers une page disparue</label>
	</fieldset>

	<fieldset>
		<legend>Sources ({f.sources.length})</legend>
		{#each f.sources as s, i (i)}
			<div class="champs source">
				<label>Page <input bind:value={s.page} /></label>
				<label>Section <input bind:value={s.titre} /></label>
				<label>Citation <input bind:value={s.citation} /></label>
				<label>Elle énonce
					<select bind:value={s.valeur}>
						<option value="originale">la valeur d’origine</option>
						<option value="corrigee">la valeur décidée</option>
					</select>
				</label>
				<button class="lien" onclick={() => f.sources.splice(i, 1)} aria-label="Retirer la source {i + 1}">Retirer</button>
			</div>
		{/each}
		<button class="discret" onclick={() => f.sources.push({ page: '', titre: '', citation: '', valeur: 'originale' })}>Ajouter une source</button>
	</fieldset>

	<fieldset>
		<legend>Exceptions validées ({f.exceptions.length})</legend>
		{#each f.exceptions as e, i (i)}
			<div class="champs source">
				<label>Destinataire <input bind:value={e.destinataire} /></label>
				<label>Valeur accordée <input bind:value={e.valeur} /></label>
				<label>Motif <input bind:value={e.motif} /></label>
				<button class="lien" onclick={() => f.exceptions.splice(i, 1)} aria-label="Retirer l’exception {i + 1}">Retirer</button>
			</div>
		{/each}
		<button class="discret" onclick={() => f.exceptions.push({ destinataire: '', valeur: f.originale, motif: '' })}>Ajouter une exception</button>
	</fieldset>

	<div class="actions">
		<button class="discret" onclick={() => lab.construire()}>Vérifier le scénario</button>
		{#if !lab.erreursScenario.length && lab.scenario}<span class="ok">Scénario valide</span>{/if}
	</div>
	{#if lab.scenario}
		<details><summary>Objets construits (Fait, Sections, Resolution)</summary><pre>{JSON.stringify(lab.scenario, null, 1)}</pre></details>
	{/if}
</div>

<style>
	.form { display: grid; gap: 0.9rem; padding-top: 0.6rem; }
	.source { padding: 0.6rem 0; border-bottom: 1px solid var(--surface-2); align-items: end; }
	fieldset > .discret { margin-top: 0.6rem; }
</style>
