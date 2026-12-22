<script lang="ts">
	let { size = 40 }: { size?: number } = $props();
</script>

<span class="mark" style:--size={`${size}px`}>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />
	</svg>
</span>

<style>
	.mark {
		display: inline-grid;
		width: var(--size);
		height: var(--size);
		flex-shrink: 0;
		border-radius: 27%;
		background: var(--party-primary);
		place-items: center;
	}
	svg {
		width: 64%;
		height: 64%;
		fill: var(--party-on-primary);
	}
</style>
