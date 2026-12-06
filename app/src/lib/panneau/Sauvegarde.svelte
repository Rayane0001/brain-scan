<script lang="ts">
	import { t } from '#lib/traduire.ts';
	import { persisterSession } from './persistance.svelte.ts';
	import { ecrire, lire } from './sauvegarde.ts';
	import type { Session } from './session.svelte.ts';

	// The visitor's work survives a reload (browser storage) and travels as a file (export, import).
	let { session, persister }: { session: Session; persister: boolean } = $props();

	let message = $state('');
	// svelte-ignore state_referenced_locally (the scan layout keys the panel on the session)
	const persistance = persisterSession(session, () => persister);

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
			message = `${t('Import refusé :', 'Import refused:')} ${(erreur as Error).message}`;
		}
		e.currentTarget.value = '';
	}
</script>

<div class="sauvegarde">
	<button class="discret" onclick={exporter}>{t('Exporter', 'Export')}</button>
	<label class="bouton discret">{t('Importer', 'Import')}<input type="file" accept="application/json,.json" onchange={importer} /></label>
	{#if message || persistance.message}<p class="trace" role="status">{message || persistance.message}</p>{/if}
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
