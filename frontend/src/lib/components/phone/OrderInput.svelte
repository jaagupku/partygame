<script lang="ts">
	import { flip } from 'svelte/animate';
	import { optionColor } from '#lib/components/tv/options.js';
	import { messages } from '#lib/i18n.js';

	let {
		items,
		options,
		disabled,
		onreorder
	}: {
		items: string[];
		/** The order on the TV; it gives every item its colour. */
		options: string[];
		disabled: boolean;
		onreorder: (items: string[]) => void;
	} = $props();

	let list: HTMLOListElement;
	let dragged = $state<number | null>(null);
	/** Repeated items keep separate keys and colours. */
	const rows = $derived.by(() => {
		const left = options.map((option, index) => ({ option, index }));
		return items.map((item) => {
			const at = left.findIndex((entry) => entry.option === item);
			return { item, index: at < 0 ? 0 : left.splice(at, 1)[0].index };
		});
	});

	function move(from: number, to: number) {
		if (disabled || to < 0 || to >= items.length || from === to) return;
		const next = [...items];
		next.splice(to, 0, ...next.splice(from, 1));
		onreorder(next);
	}
	function start(event: PointerEvent, index: number) {
		if (disabled) return;
		event.preventDefault();
		dragged = index;
	}
	function drag(event: PointerEvent) {
		if (dragged === null) return;
		const box = list.getBoundingClientRect();
		const y = event.clientY - box.top + list.scrollTop;
		// Rows are equally tall, so the slot follows from the finger alone and never flickers.
		const to = Math.min(
			items.length - 1,
			Math.max(0, Math.floor((y / list.scrollHeight) * items.length))
		);
		if (to === dragged) return;
		move(dragged, to);
		dragged = to;
	}
	function keydown(event: KeyboardEvent, index: number) {
		const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
		if (!step) return;
		event.preventDefault();
		move(index, index + step);
	}
</script>

<svelte:window
	onpointermove={drag}
	onpointerup={() => (dragged = null)}
	onpointercancel={() => (dragged = null)}
/>

<ol bind:this={list}>
	{#each rows as row, index (row.index)}
		<li
			class:dragged={dragged === index}
			class:disabled
			style:--tile={optionColor(row.index)}
			animate:flip={{ duration: 160 }}
			onpointerdown={(event) => rows.length <= 8 && start(event, index)}
		>
			<b>{index + 1}</b>
			<span class="text">{row.item}</span>
			<button
				type="button"
				{disabled}
				aria-label={`${$messages.gameplay.dragOrderItem}: ${row.item}`}
				onpointerdown={(event) => start(event, index)}
				onkeydown={(event) => keydown(event, index)}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					{#each [6, 12, 18] as y (y)}
						<circle cx="9" cy={y} r="1.8" /><circle cx="15" cy={y} r="1.8" />
					{/each}
				</svg>
			</button>
		</li>
	{/each}
</ol>

<style>
	ol {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
	}
	li {
		display: flex;
		min-height: 44px;
		max-height: 84px;
		flex: 1 1 0;
		align-items: center;
		gap: 12px;
		border-radius: 18px;
		background: linear-gradient(to right, var(--tile) 8px, var(--party-surface) 8px);
		cursor: grab;
		padding: 0 6px 0 22px;
		touch-action: none;
		user-select: none;
	}
	li:nth-child(n + 9),
	li:has(~ li:nth-child(9)) {
		touch-action: auto;
	}
	.dragged {
		z-index: 1;
		box-shadow: 0 12px 30px var(--party-shadow);
		scale: 1.03;
	}
	.disabled {
		cursor: default;
		opacity: 0.6;
	}
	b {
		width: 26px;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 24px;
	}
	.text {
		display: -webkit-box;
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 18px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	button {
		display: grid;
		width: 44px;
		height: 44px;
		flex-shrink: 0;
		cursor: inherit;
		place-items: center;
		touch-action: none;
	}
	svg {
		width: 26px;
		height: 26px;
		fill: var(--party-subtle);
	}
</style>
