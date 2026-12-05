<script lang="ts">
	import { GENRES, type SourceRappel } from './source.ts';

	let { source }: { source: SourceRappel } = $props();
</script>

<p class="provenance"><b class={source.genre}>{GENRES[source.genre]}</b> {source.libelle}</p>
