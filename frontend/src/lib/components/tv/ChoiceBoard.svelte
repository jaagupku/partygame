<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';
	import { optionColor, optionColumns, optionLetter, optionShape, tileLayout } from './options.js';
	import PlayerFace from './PlayerFace.svelte';

	let {
		options,
		reveal = false,
		correct,
		points = 0,
		picks = new Map(),
		narrow = false
	}: {
		options: string[];
		reveal?: boolean;
		correct?: string;
		points?: number;
		/** Who chose each option; shown on the reveal. */
		picks?: Map<string, Player[]>;
		/** Beside a picture: fewer columns. */
		narrow?: boolean;
	} = $props();

	let width = $state(1792);
	let height = $state(600);
	const columns = $derived(narrow ? (options.length <= 4 ? 1 : 2) : optionColumns(options.length));
	const { rows, gap, tileWidth, tileHeight, wide, slim, low } = $derived(
		tileLayout(options.length, columns, width, height)
	);
	const iconBox = $derived(rows === 1 ? 168 : slim ? Math.min(88, tileHeight - 16) : 104);
	const topRow = $derived(low ? 40 : 52);
	const maxSize = $derived(
		columns <= 2 ? (rows === 1 ? 104 : 56) : columns === 3 ? (rows === 1 ? 76 : 52) : 46
	);
	const textSize = $derived(
		fitText(
			options,
			slim
				? { width: tileWidth - 64 - iconBox - 270, height: tileHeight - 20, maxLines: 2 }
				: {
						width: tileWidth - 64 - (wide ? iconBox + 32 : 0),
						height: tileHeight - topRow - (low ? 10 : 38),
						maxLines: 4
					},
			[104, 88, 76, 64, 56, 52, 46, 42, 38, 34, 30, 26].filter((size) => size <= maxSize)
		)
	);
	const maxPile = $derived(
		slim ? 3 : Math.max(2, Math.floor((tileWidth - (wide ? iconBox + 260 : 290)) / 54))
	);
</script>

<div
	class="grid"
	style:gap={`${gap}px`}
	bind:clientWidth={width}
	bind:clientHeight={height}
	style:grid-template-columns={`repeat(${columns}, minmax(0, 1fr))`}
	style:grid-template-rows={`repeat(${rows}, minmax(0, 1fr))`}
>
	{#each options as option, index (index)}
		{@const right = reveal && option === correct}
		{@const chosen = reveal ? (picks.get(option) ?? []) : []}
		{@const shown = chosen.length > maxPile ? chosen.slice(0, maxPile - 1) : chosen}
		<div
			class="tile"
			class:slim
			class:low
			class:right
			class:wrong={reveal && !right}
			data-option={option}
			data-correct={reveal ? right : undefined}
			style:--tile={optionColor(index)}
		>
			{#if wide}{@render shape(index, iconBox)}{/if}
			<div class="text">
				<div class="top">
					{#if !wide}{@render shape(index, topRow)}{/if}
					<p class="letter">{optionLetter(index)}</p>
					{#if right && points}<p class="points">+{points}</p>{/if}
					<div class="pile">
						{#each shown as player (player.id)}
							<PlayerFace {player} size={low ? 40 : 48} />
						{/each}
						{#if shown.length < chosen.length}<b>+{chosen.length - shown.length}</b>{/if}
					</div>
				</div>
				<p class="option" style:font-size={`${textSize}px`}>{option}</p>
			</div>
		</div>
	{/each}
</div>

{#snippet shape(index: number, size: number)}
	<span class="shape" style:width={`${size}px`} style:height={`${size}px`}>
		<svg viewBox="0 0 64 64" aria-hidden="true"><path d={optionShape(index)} /></svg>
	</span>
{/snippet}

<style>
	.grid {
		display: grid;
		width: 100%;
		height: 100%;
	}
	.tile {
		display: flex;
		min-width: 0;
		min-height: 0;
		align-items: center;
		gap: 32px;
		border-radius: 32px;
		background: var(--tile);
		color: var(--party-tile-ink);
		padding: 0 32px;
		transition:
			background-color 400ms ease,
			color 400ms ease,
			box-shadow 400ms ease;
	}
	.wrong {
		background: color-mix(in srgb, var(--tile) 22%, var(--party-surface));
		color: color-mix(in srgb, var(--party-ink) 75%, var(--party-surface));
	}
	.right {
		box-shadow:
			0 0 0 5px var(--party-bg-a),
			0 0 0 10px var(--party-primary-ink);
	}
	.shape {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		border-radius: 23%;
		background: var(--party-tile-ink);
	}
	.shape svg {
		width: 62%;
		height: 62%;
	}
	.shape path {
		fill: var(--tile);
	}
	.text {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 10px;
	}
	.top {
		display: flex;
		height: 52px;
		align-items: center;
		gap: 14px;
	}
	.letter {
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		opacity: 0.8;
		white-space: nowrap;
	}
	.points {
		border-radius: 999px;
		background: var(--party-tile-ink);
		color: var(--party-media-highlight);
		padding: 4px 16px;
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		white-space: nowrap;
	}
	.low .text {
		gap: 4px;
	}
	.low .top {
		height: 40px;
	}
	.low .points {
		padding-block: 1px;
		font-size: 24px;
	}
	.slim .text {
		display: grid;
		align-items: center;
		grid-template-columns: 24px minmax(0, 1fr) 162px;
		grid-template-rows: auto auto;
		align-content: center;
		gap: 4px 24px;
	}
	.slim .top {
		display: contents;
	}
	.slim .letter,
	.slim .option {
		grid-row: 1 / 3;
	}
	.slim .letter {
		grid-column: 1;
	}
	.slim .option {
		grid-column: 2;
	}
	.slim .points,
	.slim .pile {
		grid-column: 3;
		justify-self: end;
	}
	.pile {
		display: flex;
		margin-left: auto;
		align-items: center;
		gap: 6px;
	}
	.pile :global(.face) {
		animation: pick-in 320ms cubic-bezier(0.2, 0.9, 0.2, 1.3) both;
	}
	.pile b {
		font-family: var(--font-display);
		font-size: 28px;
	}
	.option {
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	@keyframes pick-in {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tile {
			transition: none;
		}
		.pile :global(.face) {
			animation: none;
		}
	}
</style>
