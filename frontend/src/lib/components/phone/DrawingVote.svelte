<script lang="ts">
	import { optionLetter } from '#lib/components/tv/options.js';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';

	let {
		title,
		items,
		own,
		selected,
		disabled,
		onpick
	}: {
		title: string;
		/** Everything on the TV, in the same order, so the letters match. */
		items: DrawingVoteItem[];
		own?: string;
		selected?: string;
		disabled: boolean;
		onpick: (id: string) => void;
	} = $props();
	const shown = $derived(
		items
			.map((item, index) => ({ item, letter: optionLetter(index) }))
			.filter((e) => e.item.id !== own)
	);
</script>

<h1>{title}</h1>
<div class="scroll">
	<div class="drawings" class:single={shown.length <= 2}>
		{#each shown as { item, letter } (item.id)}
			<button
				type="button"
				class="drawing-vote-card"
				class:selected={selected === item.id}
				{disabled}
				aria-label={item.label}
				aria-pressed={selected === item.id}
				onclick={() => onpick(item.id)}
			>
				<DrawingDisplay drawing={item.value} />
				<b aria-hidden="true">{letter}</b>
			</button>
		{/each}
	</div>
</div>

<style>
	h1 {
		flex-shrink: 0;
		padding-bottom: 14px;
		font-size: 26px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.scroll {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		padding: 6px;
		margin: 0 -6px;
	}
	.drawings {
		display: grid;
		align-items: start;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.single {
		grid-template-columns: minmax(0, 1fr);
	}
	button {
		position: relative;
		border-radius: 16px;
		touch-action: pan-y pinch-zoom;
	}
	b {
		position: absolute;
		top: 6px;
		left: 6px;
		display: grid;
		width: 32px;
		height: 32px;
		border-radius: 9px;
		background: var(--party-media-bg);
		color: var(--party-media-ink);
		font-family: var(--font-display);
		font-size: 18px;
		place-items: center;
	}
	button :global(.drawing-display) {
		border-radius: 16px;
	}
	button:disabled {
		cursor: default;
		opacity: 0.6;
	}
	.selected {
		box-shadow:
			0 0 0 3px var(--party-bg-a),
			0 0 0 6px var(--party-primary-ink);
	}
</style>
