<script lang="ts">
	import type { Correction } from '@brainscan/moteur/rappel/index.ts';
	import Badge from './kit/Badge.svelte';
	import { ETATS, PAGE_APPROUVEE } from './libelles.ts';

	// A correction's text and what its state really means. Nothing here is ever sent or written to a document.
	let { correction }: { correction: Correction } = $props();
	const MODES = { ia: 'Rédigée par l’IA, validée par le moteur', secours: 'Texte de secours déterministe', injecte: 'Sortie injectée (test)' };
</script>

<p><Badge libelle={ETATS[correction.etat]} /></p>
{#if correction.etat === 'approuvee' && correction.cible.type === 'page'}<p class="discret-texte">{PAGE_APPROUVEE}. Brain Scan ne modifie aucun document.</p>{/if}
{#if correction.etat === 'envoyee_simulee'}<p class="discret-texte">Envoi simulé : aucun message n’est réellement parti.</p>{/if}
{#if correction.proposition}
	<p class="discret-texte">{MODES[correction.proposition.mode]}</p>
	<div class="texte"><b>{correction.proposition.objet}</b><p>{correction.proposition.texte}</p></div>
{:else}
	<p class="discret-texte">Aucun texte rédigé pour l’instant.</p>
{/if}

<style>
	.texte { padding: 0.8rem; background: var(--surface); border-left: 2px solid var(--surface-2); white-space: pre-line; }
	.texte p { margin: 0.4rem 0 0; }
</style>
