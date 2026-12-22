<script lang="ts">
	import { formatPointsLabel } from '#lib/reveal-format.js';
	import PlayerFace from './PlayerFace.svelte';

	export type ResultItem = {
		player: Player;
		/** Null while the host still has to judge the answer. */
		points: number | null;
		sub?: string;
		ready?: boolean;
	};
	let {
		text,
		count = '',
		items,
		late = false
	}: {
		/** Wait until the answer has counted up. */
		late?: boolean;
		text: string;
		count?: string;
		items: ResultItem[];
	} = $props();
	const crowd = $derived(items.length > 6);
</script>

<div class="tray" class:crowd>
	<p class="lead">
		{#if count}<b>{count}</b>{/if}
		{text}
	</p>
	<ul class:late>
		{#each items as item (item.player.id)}
			<li data-player-id={item.player.id} aria-label={item.player.name}>
				<PlayerFace player={item.player} size={crowd ? 52 : 56} done={item.ready} />
				<div>
					<p
						class="points"
						class:scored={(item.points ?? 0) > 0}
						class:lost={(item.points ?? 0) < 0}
					>
						{item.points === null ? '…' : formatPointsLabel(item.points)}
					</p>
					{#if !crowd}<p class="sub">{item.sub ?? item.player.name}</p>{/if}
				</div>
			</li>
		{/each}
	</ul>
</div>

<style>
	.late {
		animation: results-in 400ms 1700ms ease both;
	}
	@keyframes results-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.late {
			animation: none;
		}
	}
	.tray {
		display: flex;
		height: 112px;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 0 32px;
	}
	.lead {
		flex-shrink: 0;
		font-size: 32px;
		font-weight: 600;
		white-space: nowrap;
	}
	b {
		color: var(--party-primary-ink);
		font-weight: inherit;
	}
	ul {
		display: flex;
		min-width: 0;
		gap: 30px;
	}
	li {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 12px;
	}
	.points {
		color: var(--party-subtle);
		font-family: var(--font-display);
		font-size: 32px;
		font-weight: 700;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.scored {
		color: var(--party-primary-ink);
	}
	.lost {
		color: var(--party-danger);
	}
	.sub {
		overflow: hidden;
		max-width: 190px;
		color: var(--party-subtle);
		font-size: 24px;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.crowd ul {
		gap: 6px;
	}
	.crowd li {
		width: 108px;
		flex-shrink: 1;
		flex-direction: column;
		gap: 4px;
	}
	.crowd .points {
		font-size: 28px;
	}
</style>
