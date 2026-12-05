<script lang="ts">
	import SessionScan from '#lib/panneau/SessionScan.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

{#key data.cerveau}
	<SessionScan cerveau={data.cerveau} ia={data.ia}>{@render children()}</SessionScan>
{/key}
