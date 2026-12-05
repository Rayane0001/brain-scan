<script lang="ts">
	import type { RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import Badge from '#lib/rappel/centre/kit/Badge.svelte';
	import Liste from '#lib/rappel/centre/kit/Liste.svelte';
	import Tiroir from '#lib/rappel/centre/kit/Tiroir.svelte';
	import { CLASSEMENTS, ORDRE_CLASSEMENTS } from '#lib/rappel/centre/libelles.ts';
	import type { Lab } from './lab.svelte.ts';

	let { lab }: { lab: Lab } = $props();
	let choisi = $state.raw<RecuClasse | null>(null);
	let ouvert = $state(false);
	const recus = $derived(lab.impact?.resultat.recus ?? []);
	// Receipt ids may repeat on purpose (the generator's duplicates): rows are keyed by position.
	const rang = $derived(new Map(recus.map((r, i) => [r, i])));
	const filtres = ORDRE_CLASSEMENTS.map((c) => ({ id: c, libelle: CLASSEMENTS[c].texte, test: (r: RecuClasse) => r.classement === c }));
	const tris = [
		{ id: 'date', libelle: 'Plus récentes d’abord', cmp: (a: RecuClasse, b: RecuClasse) => String(b.recu.date ?? '').localeCompare(String(a.recu.date ?? '')) },
		{ id: 'classement', libelle: 'Par classement', cmp: (a: RecuClasse, b: RecuClasse) => ORDRE_CLASSEMENTS.indexOf(a.classement) - ORDRE_CLASSEMENTS.indexOf(b.classement) }
	];
	const voir = (r: RecuClasse) => { choisi = r; ouvert = true; };
</script>

<Liste items={recus} nom="reçus" {filtres} {tris} parPage={25}
	texte={(r) => `${r.recu.id} ${r.recu.destinataire}`} cle={(r) => String(rang.get(r))}>
	{#snippet ligne(r)}
		<div class="ligne">
			<button class="lien" onclick={() => voir(r)} aria-label="Voir la preuve du reçu {r.recu.id}">{r.recu.id}</button>
			<span class="qui">{r.recu.destinataire} · {r.recu.valeur_donnee} · {r.recu.date ?? 'date inconnue'}</span>
			<Badge libelle={CLASSEMENTS[r.classement]} />
		</div>
	{/snippet}
</Liste>

<Tiroir bind:ouvert titre="Reçu {choisi?.recu.id ?? ''}">
	{#if choisi}
		<div data-testid="preuve">
			<p><Badge libelle={CLASSEMENTS[choisi.classement]} /></p>
			<p><b>Preuve :</b> {choisi.preuve}</p>
			<dl class="fiche">
				<dt>Destinataire</dt><dd>{choisi.recu.destinataire}</dd>
				<dt>Valeur donnée</dt><dd>{choisi.recu.valeur_donnee}</dd>
				<dt>Date</dt><dd>{choisi.recu.date ?? 'date inconnue'}</dd>
				<dt>Origine</dt><dd>Synthétique (générée)</dd>
			</dl>
			<details><summary>Reçu brut</summary><pre>{JSON.stringify(choisi.recu, null, 1)}</pre></details>
		</div>
	{/if}
</Tiroir>

<style>
	.qui { flex: 1; font-size: 0.85rem; color: var(--discret); }
	.fiche { display: grid; grid-template-columns: max-content 1fr; gap: 0.3rem 1rem; font-size: 0.9rem; }
	.fiche dt { color: var(--neutre); }
	.fiche dd { margin: 0; }
</style>
