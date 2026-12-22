<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';
	import { optionColor, optionLetter } from '#lib/components/tv/options.js';
	import OptionShape from './OptionShape.svelte';

	let {
		options,
		selected,
		disabled,
		onpick
	}: {
		options: string[];
		selected: string | null;
		disabled: boolean;
		onpick: (option: string) => void;
	} = $props();

	let width = $state(354);
	let height = $state(560);
	// Two or three options read best as wide bars, more as tiles.
	const columns = $derived(options.length <= 3 ? 1 : 2);
	const rows = $derived(Math.ceil(options.length / columns));
	const gap = $derived(rows > 3 ? 10 : 12);
	const tile = $derived({
		width: (width - gap * (columns - 1)) / columns - 28,
		height: (height - gap * (rows - 1)) / rows - 24
	});
	const small = $derived(tile.height < 110);
	const size = $derived(
		fitText(
			options,
			{ width: tile.width, height: tile.height - (small ? 44 : 56), maxLines: 5 },
			[28, 24, 21, 19, 17, 15, 13].filter((step) => columns === 1 || step <= 21)
		)
	);
</script>

<div
	class="grid"
	bind:clientWidth={width}
	bind:clientHeight={height}
	style:gap={`${gap}px`}
	style:grid-template-columns={`repeat(${columns}, minmax(0, 1fr))`}
	style:grid-template-rows={`repeat(${rows}, minmax(0, 1fr))`}
>
	{#each options as option, index (index)}
		<button
			type="button"
			class:selected={selected === option}
			style:background={optionColor(index)}
			{disabled}
			aria-label={option}
			aria-pressed={selected === option}
			onclick={() => onpick(option)}
		>
			<span class="top">
				<OptionShape {index} size={small ? 38 : 48} />
				<b>{optionLetter(index)}</b>
			</span>
			<span class="text" style:font-size={`${size}px`}>{option}</span>
		</button>
	{/each}
</div>

<style>
	.grid {
		display: grid;
		min-height: 0;
		flex: 1;
	}
	button {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		justify-content: space-between;
		overflow: hidden;
		border-radius: 22px;
		color: var(--party-tile-ink);
		padding: 12px 14px;
		text-align: left;
		transition: transform 100ms ease;
	}
	button:active:enabled {
		transform: scale(0.97);
	}
	button:disabled {
		cursor: default;
		opacity: 0.55;
	}
	.selected {
		box-shadow:
			0 0 0 3px var(--party-bg-a),
			0 0 0 6px var(--party-primary-ink);
	}
	.selected:disabled {
		opacity: 1;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	b {
		font-size: 24px;
	}
	.text {
		font-family: var(--font-body);
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
</style>
