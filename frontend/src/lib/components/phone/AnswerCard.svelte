<script lang="ts">
	import { optionColor, optionLetter } from '#lib/components/tv/options.js';
	import OptionShape from './OptionShape.svelte';

	/** One answer, in the colour and shape it has on the TV. */
	let { text, index, check = false }: { text: string; index?: number; check?: boolean } = $props();
</script>

<div
	class="answer"
	class:option={index !== undefined}
	style:--tile={index === undefined ? undefined : optionColor(index)}
>
	{#if index !== undefined}<OptionShape {index} />{/if}
	<p>{index === undefined ? '' : `${optionLetter(index)} · `}{text}</p>
	{#if check}
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>
	{/if}
</div>

<style>
	.answer {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 14px;
		border-radius: 22px;
		background: var(--party-surface);
		padding: 16px;
		text-align: left;
	}
	.option {
		background: var(--tile);
		color: var(--party-tile-ink);
	}
	p {
		display: -webkit-box;
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 20px;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}
	.answer:not(.option) p {
		text-align: center;
	}
	svg {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
