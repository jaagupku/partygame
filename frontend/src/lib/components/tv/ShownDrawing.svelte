<script lang="ts">
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import { fitText } from '#lib/stage/fit-text.js';
	import PlayerFace from './PlayerFace.svelte';

	/** One drawing the host picked, as large as its shape allows. */
	let { title, drawing, player }: { title: string; drawing: unknown; player: Player } = $props();
	const size = $derived(
		fitText([title], { width: 760, height: 440, maxLines: 5 }, [96, 84, 72, 60, 48, 40])
	);
</script>

<div class="shown-drawing" data-shown={player.id}>
	<div class="paper"><DrawingDisplay {drawing} /></div>
	<div class="text">
		<h1 style:font-size={`${size}px`}>{title}</h1>
		<div class="artist">
			<PlayerFace {player} size={140} />
			<p>{player.name}</p>
		</div>
	</div>
</div>

<style>
	.shown-drawing {
		display: flex;
		min-height: 0;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 88px;
	}
	.paper {
		display: flex;
		height: 100%;
		flex-shrink: 0;
		align-items: center;
	}
	/* As tall as the screen allows; a wide drawing stops where the text begins. */
	.paper :global(canvas) {
		width: auto;
		max-width: 940px;
		height: auto;
		max-height: 100%;
		border-radius: 32px;
	}
	.text {
		display: flex;
		width: 760px;
		flex-direction: column;
		gap: 56px;
	}
	h1 {
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.artist {
		display: flex;
		align-items: center;
		gap: 32px;
	}
	p {
		min-width: 0;
		overflow: hidden;
		font-family: var(--font-display);
		font-size: 72px;
		font-weight: 700;
		line-height: 1.15;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
