<script module lang="ts">
	import type { Session } from './session.svelte.ts';

	const dejaChargees = new WeakSet<Session>();
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { cle, ecrire, lire } from './sauvegarde.ts';

	// The visitor's work survives a reload (browser storage) and travels as a file (export, import).
	let { session, persister }: { session: Session; persister: boolean } = $props();

	let message = $state('');
	let pret = $state(false);

	onMount(() => {
		const charger = persister && !dejaChargees.has(session);
		const texte = charger ? localStorage.getItem(cle(session.donnees)) : null;
		if (charger) dejaChargees.add(session);
		if (texte) {
			try {
				session.restaurer(lire(texte, session.donnees));
				message = 'Travail précédent restauré.';
			} catch (e) {
				message = `Sauvegarde ignorée : ${(e as Error).message}`;
			}
		}
		pret = true;
	});

	$effect(() => {
		const texte = ecrire(session.instantane, session.donnees);
		if (persister && pret) localStorage.setItem(cle(session.donnees), texte);
	});

	function exporter() {
		const lien = document.createElement('a');
		lien.href = URL.createObjectURL(new Blob([ecrire(session.instantane, session.donnees)], { type: 'application/json' }));
		lien.download = 'brain-scan.json';
		lien.click();
		URL.revokeObjectURL(lien.href);
	}

	async function importer(e: Event & { currentTarget: HTMLInputElement }) {
		const fichier = e.currentTarget.files?.[0];
		if (!fichier) return;
		try {
			session.restaurer(lire(await fichier.text(), session.donnees));
			message = `${fichier.name} importé.`;
		} catch (erreur) {
			message = `Import refusé : ${(erreur as Error).message}`;
		}
		e.currentTarget.value = '';
	}
</script>

<div class="sauvegarde">
	<button class="discret" onclick={exporter}>Exporter</button>
	<label class="bouton discret">Importer<input type="file" accept="application/json,.json" onchange={importer} /></label>
	{#if message}<p class="trace" role="status">{message}</p>{/if}
</div>

<style>
	.sauvegarde {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	label {
		position: relative;
		display: inline-flex;
		align-items: center;
		margin: 0;
	}
	input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	label:focus-within {
		outline: 2px solid var(--accord);
		outline-offset: 2px;
	}
	p {
		flex-basis: 100%;
		margin: 0;
	}
</style>
