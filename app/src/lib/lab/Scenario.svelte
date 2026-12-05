<script lang="ts">
	import type { Lab } from './lab.svelte.ts';

	let { lab }: { lab: Lab } = $props();
	const f = $derived(lab.form);
	let source = $state('');
	const choix = $derived(lab.corpus.faits.some((f) => f.id === source) ? source : lab.faitInitial);
</script>

<section aria-labelledby="t-scenario">
	<h2 id="t-scenario">1 · Scénario</h2>
	<div class="actions">
		<label>Partir d’un fait du cerveau
			<select bind:value={() => choix, (v) => (source = v)}>
				{#each lab.corpus.faits as fait (fait.id)}<option value={fait.id}>{fait.sujet}</option>{/each}
			</select>
		</label>
		<button onclick={() => lab.charger(choix)}>Charger</button>
	</div>
	<div class="grille">
		<label>Sujet <input bind:value={f.sujet} /></label>
		<label>Unité <input bind:value={f.unite} /></label>
		<label>Valeur originale <input bind:value={f.originale} /></label>
		<label>Valeur corrigée <input bind:value={f.corrigee} /></label>
		<label>Nature
			<select bind:value={f.nature}>
				<option value="correction">correction (toujours vraie)</option>
				<option value="changement">changement (règle modifiée)</option>
			</select>
		</label>
		<label>Décidé le <input type="date" bind:value={f.decideLe} /></label>
		<label>Effet le <input type="date" bind:value={f.effetLe} disabled={f.nature !== 'changement'} /></label>
		<label class="case"><input type="checkbox" bind:checked={f.preuvePrecedente} /> Preuve de la valeur précédente</label>
		<label class="case"><input type="checkbox" bind:checked={f.effetManquant} /> Date d’effet manquante</label>
		<label class="case"><input type="checkbox" bind:checked={f.sectionInconnue} /> Énoncé vers une section inconnue</label>
	</div>

	<h3>Sources</h3>
	{#each f.sources as s, i (i)}
		<fieldset class="grille">
			<legend>Source {i + 1}</legend>
			<label>Page <input bind:value={s.page} /></label>
			<label>Titre de section <input bind:value={s.titre} /></label>
			<label>Citation <input bind:value={s.citation} /></label>
			<label>Énonce
				<select bind:value={s.valeur}>
					<option value="originale">la valeur originale</option>
					<option value="corrigee">la valeur corrigée</option>
				</select>
			</label>
			<button onclick={() => f.sources.splice(i, 1)} aria-label="Retirer la source {i + 1}">Retirer</button>
		</fieldset>
	{/each}
	<button onclick={() => f.sources.push({ page: '', titre: '', citation: '', valeur: 'originale' })}>Ajouter une source</button>

	<h3>Exceptions validées</h3>
	{#each f.exceptions as e, i (i)}
		<div class="grille">
			<label>Destinataire <input bind:value={e.destinataire} /></label>
			<label>Valeur <input bind:value={e.valeur} /></label>
			<label>Motif <input bind:value={e.motif} /></label>
			<button onclick={() => f.exceptions.splice(i, 1)} aria-label="Retirer l’exception {i + 1}">Retirer</button>
		</div>
	{/each}
	<button onclick={() => f.exceptions.push({ destinataire: '', valeur: f.originale, motif: '' })}>Ajouter une exception</button>

	<div class="actions"><button class="primaire" onclick={() => lab.construire()}>Construire le scénario</button></div>
	{#if lab.erreursScenario.length}
		<ul class="erreur" role="alert">{#each lab.erreursScenario as e (e)}<li>{e}</li>{/each}</ul>
	{:else if lab.scenario}
		<details>
			<summary>Objets construits (Fait, Sections, Resolution)</summary>
			<pre>{JSON.stringify(lab.scenario, null, 1)}</pre>
		</details>
	{/if}
</section>

<style>
	fieldset { border: 1px solid var(--surface-2); margin: 0.3rem 0; }
</style>
