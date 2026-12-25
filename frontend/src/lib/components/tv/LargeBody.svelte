<script lang="ts">
	import StepBodyMarkdown from '#lib/components/markdown/StepBodyMarkdown.svelte';
	import { fitMarkdown } from '#lib/stage/fit-text.js';

	/** The question's text as the main thing on the screen, such as a clue in emojis. */
	let { source, width, height }: { source: string; width: number; height: number } = $props();
	const size = $derived(
		fitMarkdown(source, { width, height }, [200, 160, 128, 104, 88, 72, 60, 52, 44, 38, 34])
	);
</script>

<div class="large" data-large-body style:font-size={`${size}px`} style:max-width={`${width}px`}>
	<StepBodyMarkdown {source} inheritSize />
</div>

<style>
	.large {
		min-height: 0;
		overflow: hidden;
		font-weight: 600;
		line-height: 1.2;
		overflow-wrap: anywhere;
		text-align: center;
	}
	.large :global(:is(ul, ol)) {
		width: fit-content;
		margin-inline: auto;
		text-align: left;
	}
</style>
