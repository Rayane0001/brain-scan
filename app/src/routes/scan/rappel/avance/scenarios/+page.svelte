<script lang="ts">
	import { lireLab } from '#lib/lab/contexte.ts';
	import StudioRappel from '#lib/rappel/studio/StudioRappel.svelte';

	const lab = lireLab();
</script>

<StudioRappel {lab} />
