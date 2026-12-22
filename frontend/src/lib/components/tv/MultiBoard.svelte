<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';
	import { formatPointsLabel, type RevealedOptionState } from '#lib/reveal-format.js';
	import { optionColor, optionColumns, tileLayout } from './options.js';
	import PlayerFace from './PlayerFace.svelte';

	let {
		options,
		reveal = false,
		picks = new Map(),
		narrow = false
	}: {
		options: RevealedOptionState[];
		reveal?: boolean;
		picks?: Map<string, Player[]>;
		narrow?: boolean;
	} = $props();

	let width = $state(1792);
	let height = $state(600);
	const columns = $derived(narrow ? (options.length <= 4 ? 1 : 2) : optionColumns(options.length));
	const { rows, gap, tileWidth, tileHeight, wide, slim, low } = $derived(
		tileLayout(options.length, columns, width, height)
	);
	const topRow = $derived(low ? 40 : 52);
	const box = $derived(wide ? Math.min(72, tileHeight - 16) : topRow);
	const textSize = $derived(
		fitText(
			options.map((entry) => entry.option),
			slim
				? { width: tileWidth - 70 - box - 32 - 234, height: tileHeight - 20, maxLines: 2 }
				: {
						width: tileWidth - 70 - (wide ? box + 32 : 0),
						height: tileHeight - topRow - (low ? 10 : 38),
						maxLines: 3
					},
			[48, 42, 38, 34, 30, 26]
		)
	);
	const maxPile = $derived(
		slim ? 3 : Math.max(2, Math.floor((tileWidth - (wide ? box + 260 : 260)) / 54))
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
	{#each options as entry, index (index)}
		{@const chosen = reveal ? (picks.get(entry.option) ?? []) : []}
		{@const shown = chosen.length > maxPile ? chosen.slice(0, maxPile - 1) : chosen}
		<div
			class="tile"
			class:slim
			class:low
			class:right={reveal && entry.correct}
			class:wrong={reveal && !entry.correct}
			data-option={entry.option}
			data-correct={reveal ? entry.correct : undefined}
			style:--tile={optionColor(index)}
		>
			{#if wide}{@render checkbox(entry.correct)}{/if}
			<div class="text">
				<div class="top">
					{#if !wide}{@render checkbox(entry.correct)}{/if}
					<p class="number">{index + 1}</p>
					{#if reveal && entry.points !== 0}
						<p class="points">{formatPointsLabel(entry.points)}</p>
					{/if}
					<div class="pile">
						{#each shown as player (player.id)}
							<PlayerFace {player} size={low ? 40 : 48} />
						{/each}
						{#if shown.length < chosen.length}<b>+{chosen.length - shown.length}</b>{/if}
					</div>
				</div>
				<p class="option" style:font-size={`${textSize}px`}>{entry.option}</p>
			</div>
		</div>
	{/each}
</div>

{#snippet checkbox(correct: boolean)}
	<span class="box" style:width={`${box}px`} style:height={`${box}px`}>
		{#if reveal}
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d={correct ? 'M4 12.5l5 5L20 6.5' : 'M6 6l12 12M18 6L6 18'} />
			</svg>
		{/if}
	</span>
{/snippet}

<style>
	.grid {
		display: grid;
		width: 100%;
		height: 100%;
	}
	.tile {
		--tone: var(--party-primary);
		display: flex;
		min-width: 0;
		min-height: 0;
		align-items: center;
		gap: 32px;
		border: 3px solid var(--party-border);
		border-radius: 32px;
		background: var(--party-surface);
		padding: 0 32px;
		transition: border-color 400ms ease;
	}
	.right {
		border-color: var(--party-primary-ink);
	}
	.wrong {
		--tone: var(--party-danger);
	}
	.wrong .option {
		color: var(--party-subtle);
	}
	.box {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		border: 5px solid var(--tile);
		border-radius: 25%;
	}
	.right .box {
		border-color: var(--party-primary);
		background: var(--party-primary);
	}
	.wrong .box {
		border-color: var(--party-border);
		background: var(--party-border);
	}
	.box svg {
		width: 80%;
		height: 80%;
		fill: none;
		stroke: var(--party-on-primary);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 3;
	}
	.wrong svg {
		stroke: var(--party-danger);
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
	.number {
		color: var(--party-subtle);
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
	}
	.option {
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.points {
		border-radius: 999px;
		background: var(--tone);
		color: var(--party-on-primary);
		padding: 4px 16px;
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		white-space: nowrap;
	}
	.wrong .points {
		color: var(--party-on-danger);
	}
	.pile {
		display: flex;
		margin-left: auto;
		align-items: center;
		gap: 6px;
	}
	.pile b {
		font-family: var(--font-display);
		font-size: 28px;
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
	.slim .number,
	.slim .option {
		grid-row: 1 / 3;
	}
	.slim .number {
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
</style>
