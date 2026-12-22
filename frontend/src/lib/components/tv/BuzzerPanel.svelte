<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { formatPointsLabel } from '#lib/reveal-format.js';
	import { fitText } from '#lib/stage/fit-text.js';
	import PlayerFace from './PlayerFace.svelte';
	import type { ResultItem } from './ResultTray.svelte';

	let {
		active = false,
		buzzed,
		results
	}: { active?: boolean; buzzed?: Player; results?: ResultItem[] } = $props();
	/** On the reveal: the players whose buzz changed their score. */
	const judged = $derived((results ?? []).filter((item) => item.points).slice(0, 4));
	const nameSize = $derived(
		fitText([buzzed?.name ?? ''], { width: 640, height: 160, maxLines: 2 }, [72, 60, 48, 40])
	);
</script>

<div class="panel">
	{#if results}
		{#each judged as item (item.player.id)}
			{@const right = (item.points ?? 0) > 0}
			<div class="row" class:right>
				<PlayerFace player={item.player} size={88} />
				<p class="name">{item.player.name}</p>
				<svg class="verdict" viewBox="0 0 24 24" aria-hidden="true">
					<path d={right ? 'M4 12.5l5 5L20 6.5' : 'M6 6l12 12M18 6L6 18'} />
				</svg>
				<p class="points">{formatPointsLabel(item.points ?? 0)}</p>
			</div>
		{:else}
			<div class="center off">{@render button()}</div>
		{/each}
	{:else if buzzed}
		{#key buzzed.id}
			<div class="center pop" data-buzzed={buzzed.id}>
				<PlayerFace player={buzzed} size={236} ring />
				<p class="big" style:font-size={`${nameSize}px`}>{buzzed.name}</p>
			</div>
		{/key}
	{:else}
		<div class="center" class:off={!active}>
			{@render button()}
			{#if active}<p class="big">{$messages.tv.buzz}</p>{/if}
		</div>
	{/if}
</div>

{#snippet button()}
	<span class="rim">
		<span class="button">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
		</span>
	</span>
{/snippet}

<style>
	.panel {
		display: flex;
		min-width: 0;
		flex: 1 1 0;
		flex-direction: column;
		justify-content: center;
		gap: 20px;
		border-radius: 32px;
		background: var(--party-surface);
		padding: 32px;
	}
	.center {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 28px;
		text-align: center;
	}
	.off {
		opacity: 0.35;
	}
	.pop {
		animation: buzz-in 420ms cubic-bezier(0.2, 0.95, 0.25, 1.3) both;
	}
	.big {
		font-family: var(--font-display);
		font-size: 72px;
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.rim,
	.button {
		display: grid;
		border-radius: 50%;
		place-items: center;
	}
	.rim {
		width: 236px;
		height: 236px;
		background: var(--party-border);
	}
	.button {
		width: 190px;
		height: 190px;
		background: var(--party-buzzer);
		box-shadow: inset 0 -14px 0 var(--party-buzzer-edge);
	}
	.button svg {
		width: 96px;
		height: 96px;
		fill: none;
		stroke: var(--party-tile-ink);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2.2;
	}
	.row {
		--tone: var(--party-danger);
		display: flex;
		height: 150px;
		min-height: 0;
		align-items: center;
		gap: 22px;
		border-radius: 28px;
		background: color-mix(in srgb, var(--party-surface) 60%, var(--party-bg-a));
		padding: 0 28px;
	}
	.right {
		--tone: var(--party-primary-ink);
		box-shadow: inset 0 0 0 4px var(--tone);
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 42px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.verdict {
		width: 52px;
		height: 52px;
		flex-shrink: 0;
		fill: none;
		stroke: var(--tone);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2.8;
	}
	.points {
		color: var(--tone);
		font-family: var(--font-display);
		font-size: 46px;
		font-weight: 700;
	}
	@keyframes buzz-in {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pop {
			animation: none;
		}
	}
</style>
