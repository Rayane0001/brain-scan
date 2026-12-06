<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
	import { iaServeur } from '#lib/assistant/client.ts';
	import Panneau from '#lib/panneau/Panneau.svelte';
	import { creerSession } from '#lib/panneau/session.svelte.ts';

	let { donnees, modele }: { donnees: DonneesCerveau; modele: string | null } = $props();

	// The same model as the published brains: rewording a fixed page, a free question, the agent, on these pages.
	// svelte-ignore state_referenced_locally (one brain per scan: the page mounts this component again for the next one)
	const session = creerSession(donnees, modele ? iaServeur(modele, donnees) : undefined);
	session.scanner();
</script>

<div class="cerveau">
	<Cerveau
		noeuds={session.noeuds}
		liens={session.liens}
		etats={session.etats}
		selection={session.selection}
		chemin={session.chemin}
		onde={session.onde}
		onselect={session.selectionner}
		onlien={session.lier}
		actions={() => []}
	/>
</div>
<Panneau {session} />

<style>
	.cerveau {
		position: relative;
		min-height: 0;
	}
	/* The brain fits its row: at its own minimum height it overflowed on a phone, and the panel hid its legend. */
	.cerveau > :global(.cerveau) {
		min-height: 0;
	}
</style>
