<script lang="ts">
	import { optionColor, optionShape } from '#lib/components/tv/options.js';

	let { index, size = 48 }: { index: number; size?: number } = $props();
</script>

<span class="shape" style:width={`${size}px`} style:height={`${size}px`}>
	<svg viewBox="0 0 64 64" aria-hidden="true">
		<path d={optionShape(index)} fill={optionColor(index)} />
	</svg>
</span>

<style>
	.shape {
		display: grid;
		flex-shrink: 0;
		border-radius: 29%;
		background: var(--party-tile-ink);
		place-items: center;
	}
	svg {
		width: 62%;
		height: 62%;
	}
</style>
