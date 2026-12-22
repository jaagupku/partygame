<script lang="ts" generics="Item extends { id: string; value?: unknown }">
	import type { Snippet } from 'svelte';
	import { artLayout, drawingAspect } from './art-layout.js';

	/** Drawings in the shape of the phones they were made on, as large as the space allows. */
	let { items, children }: { items: Item[]; children: Snippet<[Item, number]> } = $props();
	let width = $state(1792);
	let height = $state(780);
	const layout = $derived(
		artLayout(
			items.map((item) => drawingAspect(item.value)),
			width,
			height
		)
	);
	/** One label style for the whole set. */
	const compact = $derived(layout.sizes.some((size) => size.width < 300));
	const rows = $derived(
		Array.from({ length: Math.ceil(items.length / layout.columns) }, (_, row) =>
			items.slice(row * layout.columns, (row + 1) * layout.columns)
		)
	);
</script>

<div
	class="area"
	data-compact={compact || undefined}
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	<div class="rows">
		{#each rows as row, r (r)}
			<div class="row">
				{#each row as item, c (item.id)}
					{@const index = r * layout.columns + c}
					{@const size = layout.sizes[index]}
					<div
						class="paper"
						style:width={`${size?.width ?? 0}px`}
						style:height={`${size?.height ?? 0}px`}
					>
						{@render children(item, index)}
					</div>
				{/each}
			</div>
		{/each}
	</div>
</div>

<style>
	.area {
		position: relative;
		min-width: 0;
		min-height: 0;
		flex: 1;
	}
	.rows {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 24px;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 24px;
	}
	.paper {
		flex-shrink: 0;
	}
	.paper > :global(*) {
		width: 100%;
		height: 100%;
	}
</style>
