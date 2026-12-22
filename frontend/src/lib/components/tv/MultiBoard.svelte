<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';
	import { formatPointsLabel, type RevealedOptionState } from '#lib/reveal-format.js';
	import { optionColor, optionColumns } from './options.js';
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
	const rows = $derived(Math.ceil(options.length / columns));
	const tileWidth = $derived((width - 24 * (columns - 1)) / columns);
	const tileHeight = $derived((height - 24 * (rows - 1)) / rows);
	/** Low rows, e.g. beside a picture: players stand after the text. */
	const slim = $derived(tileHeight < 170);
	const textSize = $derived(
		fitText(
			options.map((entry) => entry.option),
			slim
				? { width: tileWidth - 72 - 32 - 80 - 40 - 180, height: tileHeight - 24, maxLines: 2 }
				: { width: tileWidth - 72 - 32 - 80, height: tileHeight - 120, maxLines: 3 },
			[48, 42, 38, 34, 30, 26]
		)
	);
	const maxPile = $derived(slim ? 3 : Math.max(2, Math.floor((tileWidth - 40) / 56)));
</script>

<div
	class="grid"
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
			class:right={reveal && entry.correct}
			class:wrong={reveal && !entry.correct}
			data-option={entry.option}
			data-correct={reveal ? entry.correct : undefined}
			style:--tile={optionColor(index)}
		>
			<span class="box">
				{#if reveal}
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d={entry.correct ? 'M4 12.5l5 5L20 6.5' : 'M6 6l12 12M18 6L6 18'} />
					</svg>
				{/if}
			</span>
			<div class="text">
				<p class="number">{index + 1}</p>
				<p class="option" style:font-size={`${textSize}px`}>{entry.option}</p>
			</div>
			{#if reveal && entry.points !== 0}
				<p class="points">{formatPointsLabel(entry.points)}</p>
			{/if}
			{#if shown.length}
				<div class="pile">
					{#each shown as player (player.id)}<PlayerFace {player} size={48} />{/each}
					{#if shown.length < chosen.length}<b>+{chosen.length - shown.length}</b>{/if}
				</div>
			{/if}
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
	.tile {
		--tone: var(--party-primary);
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 0;
		align-items: center;
		gap: 32px;
		border: 3px solid var(--party-border);
		border-radius: 32px;
		background: var(--party-surface);
		padding: 0 40px;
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
		width: 72px;
		height: 72px;
		flex-shrink: 0;
		place-items: center;
		border: 5px solid var(--tile);
		border-radius: 18px;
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
		width: 48px;
		height: 48px;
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
		flex-direction: column;
		gap: 4px;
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
		position: absolute;
		top: 20px;
		right: 20px;
		border-radius: 999px;
		background: var(--tone);
		color: var(--party-on-primary);
		padding: 4px 16px;
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 700;
	}
	.wrong .points {
		color: var(--party-on-danger);
	}
	.pile {
		position: absolute;
		right: 20px;
		bottom: 16px;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.pile b {
		font-family: var(--font-display);
		font-size: 28px;
	}
	.slim .text {
		flex-direction: row;
		align-items: center;
		gap: 24px;
		margin-right: 180px;
	}
	.slim .points {
		top: 10px;
		padding-block: 1px;
	}
	.slim .pile {
		bottom: 10px;
	}
</style>
