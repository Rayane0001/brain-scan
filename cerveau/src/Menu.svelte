<script lang="ts">
	import type { ActionMenu } from '@brainscan/moteur/types.ts';

	// The right-click menu of a node or a link. A popover: Escape and a click outside close it.
	export type Ouvert = { x: number; y: number; titre: string; entrees: ActionMenu[] };
	let { menu = $bindable() }: { menu: Ouvert | null } = $props();

	let element: HTMLDivElement;

	$effect(() => {
		if (!menu) return;
		element.showPopover();
		element.querySelector('button')?.focus();
	});

	function naviguer(e: KeyboardEvent) {
		const items = [...element.querySelectorAll('button')];
		const i = items.indexOf(document.activeElement as HTMLButtonElement);
		const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key];
		if (!pas) return;
		e.preventDefault();
		items[(i + pas + items.length) % items.length]?.focus();
	}
</script>

<div
	bind:this={element}
	popover
	class="menu"
	role="menu"
	tabindex="-1"
	aria-label={menu?.titre}
	style:left="{menu?.x ?? 0}px"
	style:top="{menu?.y ?? 0}px"
	onkeydown={naviguer}
	ontoggle={(e) => e.newState === 'closed' && (menu = null)}
>
	{#if menu}
		<p>{menu.titre}</p>
		{#each menu.entrees as entree (entree.libelle)}
			<button
				role="menuitem"
				onclick={() => {
					element.hidePopover();
					entree.action();
				}}>{entree.libelle}</button
			>
		{/each}
	{/if}
</div>

<style>
	.menu {
		position: fixed;
		inset: auto;
		margin: 0;
		min-width: 13rem;
		max-width: 20rem;
		padding: 0.35rem;
		color: var(--encre);
		background: var(--surface);
		border: 1px solid var(--surface-2);
		border-radius: 0.6rem;
		box-shadow: 0 0.6rem 2rem rgb(0 0 0 / 0.5);
	}
	p {
		margin: 0;
		padding: 0.35rem 0.6rem 0.45rem;
		font: 600 0.75rem/1.3 var(--police-code, monospace);
		color: var(--discret);
		overflow-wrap: anywhere;
	}
	button {
		display: block;
		width: 100%;
		padding: 0.5rem 0.6rem;
		font: inherit;
		font-size: 0.9rem;
		text-align: start;
		color: inherit;
		background: none;
		border: 0;
		border-radius: 0.4rem;
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		background: var(--surface-2);
		outline: none;
	}
	button:focus-visible {
		box-shadow: inset 0 0 0 2px var(--accord);
	}
</style>
