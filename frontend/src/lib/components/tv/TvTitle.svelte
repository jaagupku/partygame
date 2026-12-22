<script lang="ts">
	import { fitText } from '#lib/stage/fit-text.js';

	let {
		title,
		kicker = '',
		width = 1740,
		lines = 2,
		sizes = [72, 64, 56, 48, 40]
	}: {
		title: string;
		kicker?: string;
		width?: number;
		lines?: number;
		sizes?: number[];
	} = $props();
	const size = $derived(fitText([title], { width, height: 999, maxLines: lines }, sizes));
</script>

<div class="title">
	{#if kicker}<p>{kicker}</p>{/if}
	<h1 style:font-size={`${size}px`}>{title}</h1>
</div>

<style>
	.title {
		display: flex;
		flex-shrink: 0;
		flex-direction: column;
		gap: 16px;
	}
	p {
		color: var(--party-primary-ink);
		font-size: 28px;
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	h1 {
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
</style>
