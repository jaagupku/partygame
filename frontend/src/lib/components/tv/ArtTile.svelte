<script lang="ts">
	import type { Snippet } from 'svelte';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import PlayerFace from './PlayerFace.svelte';

	let {
		drawing,
		letter,
		artist,
		artistName = '',
		points,
		voters = [],
		win = false,
		animate = false,
		replayKey = '',
		id,
		corner
	}: {
		drawing: unknown;
		letter: string;
		artist?: Player;
		artistName?: string;
		/** Shown with the artist's name once known. */
		points?: string;
		voters?: { player: Player; delay?: number }[];
		win?: boolean;
		animate?: boolean;
		replayKey?: string;
		id?: string;
		/** Replaces the voters, e.g. with a plain vote count. */
		corner?: Snippet;
	} = $props();
</script>

<article class="tile" class:win data-artwork-id={id}>
	<div class="art"><DrawingDisplay {drawing} {animate} {replayKey} durationMs={1500} /></div>
	<p class="letter">{letter}</p>
	{#if corner}
		<div class="corner">{@render corner()}</div>
	{:else if voters.length}
		<ul class="corner">
			{#each voters as voter (voter.player.id)}
				<li data-voter-id={voter.player.id}>
					<PlayerFace player={voter.player} size={voters.length > 5 ? 44 : 52} />
				</li>
			{/each}
		</ul>
	{/if}
	{#if artistName}
		<div class="plate artist">
			{#if artist}<PlayerFace player={artist} size={52} />{/if}
			<p>{artistName}</p>
		</div>
	{/if}
	{#if points}<p class="plate points" class:none={points === '0'}>{points}</p>{/if}
</article>

<style>
	.tile {
		position: relative;
		min-width: 0;
		min-height: 0;
		border-radius: 32px;
		background: var(--party-paper);
		transition: box-shadow 300ms ease;
	}
	.win {
		box-shadow:
			0 0 0 5px var(--party-bg-a),
			0 0 0 10px var(--party-primary-ink);
	}
	.art {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: inherit;
	}
	.art :global(canvas) {
		width: 100%;
		height: 100%;
		border: 0;
		object-fit: contain;
	}
	.letter {
		position: absolute;
		top: 14px;
		left: 14px;
		display: grid;
		width: 64px;
		height: 64px;
		border-radius: 18px;
		background: var(--party-media-bg);
		color: var(--party-media-ink);
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
		place-items: center;
	}
	.corner {
		position: absolute;
		top: 14px;
		right: 14px;
		display: flex;
		max-width: calc(100% - 110px);
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
		border-radius: 36px;
		background: color-mix(in srgb, var(--party-media-bg) 90%, transparent);
		padding: 6px;
	}
	li {
		display: flex;
		animation: voter-in 350ms cubic-bezier(0.2, 0.9, 0.2, 1.3) both;
	}
	.plate {
		position: absolute;
		bottom: 14px;
		display: flex;
		height: 72px;
		align-items: center;
		gap: 12px;
		border-radius: 22px;
		background: color-mix(in srgb, var(--party-media-bg) 90%, transparent);
		color: var(--party-media-ink);
		padding: 0 20px;
	}
	.artist {
		left: 14px;
		max-width: calc(100% - 180px);
		padding-left: 10px;
		font-size: 30px;
		font-weight: 700;
	}
	.artist p {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.points {
		right: 14px;
		color: var(--party-primary);
		font-family: var(--font-display);
		font-size: 42px;
		font-weight: 700;
	}
	/* Many or narrow papers: the points take the place of the vote count, which says the same. */
	:global([data-compact]) .artist {
		right: 14px;
		max-width: none;
		gap: 8px;
		padding-right: 12px;
		font-size: 26px;
	}
	:global([data-compact]) .artist :global(.face) {
		--size: 40px !important;
	}
	:global([data-compact]) .corner {
		display: none;
	}
	:global([data-compact]) .points {
		top: 14px;
		bottom: auto;
		height: 64px;
		padding: 0 14px;
		font-size: 36px;
	}
	.none {
		color: var(--party-media-subtle);
	}
	@keyframes voter-in {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none;
		}
	}
</style>
