<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';

	/** What the question kept quiet about, such as the name of a painting. */
	let {
		text = '',
		width,
		lines = 2,
		reserve = false
	}: {
		text?: string;
		width: number;
		lines?: number;
		/** Keeps the room before the reveal, so nothing moves when the text appears. */
		reserve?: boolean;
	} = $props();
	const LINE = 1.25;
	const size = $derived(
		fitText(
			[text],
			{ width, height: Infinity, maxLines: lines },
			reserve ? [40, 36, 32, 28] : [44, 40, 36, 32, 28]
		)
	);
</script>

{#if text || reserve}
	<div class="room" style:height={reserve ? `${Math.ceil(lines * 40 * LINE)}px` : undefined}>
		{#if text}
			<p data-note style:font-size={`${size}px`} style:line-height={LINE}>{text}</p>
		{/if}
	</div>
{/if}

<style>
	.room {
		flex-shrink: 0;
	}
	p {
		color: var(--party-ink);
		font-family: var(--font-body);
		font-weight: 600;
		letter-spacing: normal;
		overflow-wrap: anywhere;
		text-wrap: pretty;
		animation: note-in 500ms 300ms ease both;
	}
	@keyframes note-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		p {
			animation: none;
		}
	}
</style>
