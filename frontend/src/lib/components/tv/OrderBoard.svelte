<script lang="ts">
	import { flip } from 'svelte/animate';
	import { fitText } from '#lib/stage/fit-text.js';
	import { optionColor, optionLetter } from './options.js';

	let {
		options,
		order,
		reveal = false,
		narrow = false
	}: {
		/** Items as the question lists them; an item keeps its letter and colour when it moves. */
		options: string[];
		/** Indexes into `options`, in the order to show. */
		order: number[];
		reveal?: boolean;
		narrow?: boolean;
	} = $props();

	let width = $state(1792);
	let height = $state(600);
	const columns = $derived(
		narrow
			? options.length <= 5
				? 1
				: 2
			: options.length <= 6
				? options.length
				: Math.ceil(options.length / 2)
	);
	const rows = $derived(Math.ceil(options.length / columns));
	const tileWidth = $derived((width - 24 * (columns - 1)) / columns);
	const tileHeight = $derived((height - 24 * (rows - 1)) / rows);
	const flat = $derived(tileHeight < 230);
	const textSize = $derived(
		fitText(
			options,
			flat
				? { width: tileWidth - 160, height: tileHeight - 24 }
				: { width: tileWidth - 56, height: tileHeight - 230 },
			[48, 44, 40, 36, 32, 28, 26]
		)
	);
</script>

<div
	class="grid"
	class:flat
	bind:clientWidth={width}
	bind:clientHeight={height}
	style:grid-template-columns={`repeat(${columns}, minmax(0, 1fr))`}
	style:grid-template-rows={`repeat(${rows}, minmax(0, 1fr))`}
>
	{#each order as index, place (index)}
		<div
			class="card"
			class:placed={reveal}
			data-option={options[index]}
			animate:flip={{ duration: 700 }}
			style:--tile={optionColor(index)}
		>
			<span class="mark">{reveal ? place + 1 : optionLetter(index)}</span>
			<p style:font-size={`${textSize}px`}>{options[index]}</p>
		</div>
	{/each}
</div>

<style>
	.grid {
		display: grid;
		width: 100%;
		height: 100%;
		gap: 24px;
	}
	.card {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 28px;
		border-radius: 32px;
		background: var(--party-surface);
		padding: 24px 28px;
		text-align: center;
	}
	.placed {
		box-shadow: inset 0 0 0 3px var(--party-primary-ink);
	}
	.mark {
		display: grid;
		width: 140px;
		height: 140px;
		flex-shrink: 0;
		place-items: center;
		border-radius: 50%;
		background: var(--tile);
		color: var(--party-tile-ink);
		font-family: var(--font-display);
		font-size: 72px;
		font-weight: 700;
	}
	p {
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.flat .card {
		flex-direction: row;
		justify-content: flex-start;
		padding: 12px 28px;
		text-align: left;
	}
	.flat .mark {
		width: 76px;
		height: 76px;
		font-size: 42px;
	}
</style>
