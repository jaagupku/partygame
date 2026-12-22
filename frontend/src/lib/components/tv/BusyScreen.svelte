<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fitText } from '#lib/stage/fit-text.js';
	import TimerRing from './TimerRing.svelte';

	let {
		title,
		seconds,
		total,
		paused = false,
		children
	}: {
		title: string;
		seconds?: number;
		total?: number | null;
		paused?: boolean;
		children?: Snippet;
	} = $props();
	const width = $derived(seconds === undefined ? 1700 : 1060);
	const size = $derived(
		fitText([title], { width, height: 560, maxLines: 5 }, [104, 92, 80, 68, 56, 46])
	);
</script>

<div class="busy">
	{#if seconds !== undefined}<TimerRing {seconds} {total} {paused} size={560} />{/if}
	<div class="text">
		<h1 style:font-size={`${size}px`}>{title}</h1>
		{@render children?.()}
	</div>
</div>

<style>
	.busy {
		display: flex;
		min-height: 0;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 120px;
	}
	.text {
		display: flex;
		max-width: 1060px;
		flex-direction: column;
		gap: 36px;
	}
	h1 {
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
</style>
