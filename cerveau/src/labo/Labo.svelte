<script lang="ts">
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { etatsNoeuds, trancher } from '@brainscan/moteur/moteur.ts';
	import type { EtatNoeud, Lien, Noeud, PropsCerveau } from '@brainscan/moteur/types.ts';
	import Cerveau from '../Cerveau3D.svelte';

	// Test bench for the brain alone: no panel, no session, no app. Each button stands in for
	// something the app does, so every prop can be tried by hand. Point `Cerveau` at ../Cerveau.svelte to compare.
	const sansApprobation = { pages: [], personnes: [] };
	// Stress mode, ?noeuds=3000: a random graph of that size, to judge the brain with thousands of nodes.
	const taille = Number(new URLSearchParams(location.search).get('noeuds')) || 0;
	const hasard = () => (Math.random() - 0.5) * 220;
	const foule: Noeud[] = Array.from({ length: taille }, (_, i) => ({ id: `X-${i}`, type: i % 4 ? 'section' : 'fait', libelle: `Nœud ${i}`, domaine: 'x', x: hasard(), y: hasard(), z: hasard() }));
	const lienFoule = (i: number): Lien => ({ source: `X-${i}`, cible: `X-${Math.floor(Math.random() * taille)}`, type: 'depend', valide: true });
	const etatFoule = (i: number): EtatNoeud => (i % 4 ? 'neutre' : i % 20 ? 'accorde' : 'conflit');
	const noeuds = taille ? foule : donnees.noeuds;
	const premier = donnees.faits[0];
	const etatsDepart = () =>
		taille ? Object.fromEntries(foule.map((n, i) => [n.id, etatFoule(i)])) : etatsNoeuds(donnees, donnees.faits, donnees.recus, sansApprobation);

	let selection = $state<string | null>(null);
	let chemin = $state<string[]>([]);
	let onde = $state<PropsCerveau['onde']>(null);
	let etats = $state(etatsDepart());
	const liensDepart = taille ? Array.from({ length: taille }, (_, i) => lienFoule(i)) : donnees.liens;
	let liens = $state<Lien[]>(liensDepart);

	// Decide the first fact with its first value, as the panel would: the repair wave starts from it.
	function trancherPremier() {
		const decide = trancher(premier, premier.enonces[0].valeur, 'labo', donnees.recus).fait;
		selection = premier.id;
		etats = etatsNoeuds(donnees, donnees.faits.map((f) => (f.id === premier.id ? decide : f)), donnees.recus, sansApprobation);
		onde = 'reparation';
	}
	function reinitialiser() {
		selection = null;
		chemin = [];
		onde = null;
		etats = etatsDepart();
		liens = liensDepart;
	}
	const nom = (id: string | null) => donnees.noeuds.find((n) => n.id === id)?.libelle ?? 'aucune';
</script>

<main>
	<Cerveau
		{noeuds}
		{liens}
		{etats}
		{selection}
		{chemin}
		{onde}
		onselect={(id) => (selection = selection === id ? null : id)}
		onlien={(source, cible) => (liens = [...liens, { source, cible, type: 'depend', valide: true }])}
	/>
	<section aria-label="Banc d'essai">
		<h1>Banc d'essai <span>cerveau seul</span></h1>
		<div class="actions">
			<button onclick={() => (onde = onde === 'scan' ? null : 'scan')} aria-pressed={onde === 'scan'}>Scanner</button>
			<button
				onclick={() => (chemin = [...premier.enonces.map((e) => e.section), premier.id])}
				title="Dans l'application, poser une question à l'assistant dessine ce chemin : les pages parcourues pour trouver la réponse."
				>Simuler une question</button
			>
			<button onclick={trancherPremier} title="Choisir la première valeur de « {premier.sujet} »">Choisir une valeur</button>
			<button onclick={reinitialiser}>Réinitialiser</button>
		</div>
		<p>Sélection : {nom(selection)} · {liens.length - donnees.liens.length} lien(s) ajouté(s)</p>
	</section>
</main>

<style>
	main {
		position: relative;
		height: 100dvh;
	}
	section {
		/* Bottom right: the brain owns the top (toolbar, scan count) and the bottom left (legend). */
		position: absolute;
		right: 0.8rem;
		bottom: 0.6rem;
		max-width: min(30rem, calc(100% - 1.6rem));
		text-align: right;
		pointer-events: none;
	}
	h1 {
		margin: 0 0 0.45rem;
		font: 800 1.15rem/1 var(--police-titre);
		color: var(--accord);
	}
	h1 span {
		color: var(--encre);
		font-weight: 600;
		opacity: 0.6;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.3rem;
	}
	button {
		min-height: 2rem;
		padding: 0.3rem 0.65rem;
		border: 1px solid var(--surface-2);
		background: var(--surface);
		color: var(--encre);
		font: 600 0.72rem var(--police-texte);
		cursor: pointer;
		pointer-events: auto;
	}
	button:hover,
	button[aria-pressed='true'] {
		border-color: var(--accord);
	}
	p {
		margin: 0.45rem 0 0;
		font-size: 0.72rem;
		opacity: 0.7;
	}
	@media (max-width: 760px) {
		section {
			bottom: 2.6rem;
		}
	}
</style>
