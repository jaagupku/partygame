<script lang="ts">
	import type { Snippet } from 'svelte';

	/** A centred phone screen: a mark, one short line and sometimes something below it. */
	let {
		title = '',
		mark,
		alert = false,
		children
	}: {
		title?: string;
		mark?: 'check' | 'cross' | 'clock' | 'tv';
		alert?: boolean;
		children?: Snippet;
	} = $props();
	const paths = {
		check: 'M4 12.5l5 5L20 6.5',
		cross: 'M6 6l12 12M18 6L6 18',
		clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0.01 0Z',
		tv: 'M3 5h18v12H3zM8 21h8'
	};
</script>

<div class="message" role={alert ? 'alert' : 'status'}>
	{#if mark}
		<span class={`mark ${mark}`}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[mark]} /></svg>
		</span>
	{/if}
	{#if title}<h1>{title}</h1>{/if}
	{@render children?.()}
</div>

<style>
	.message {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 22px;
		text-align: center;
	}
	h1 {
		font-size: 34px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.mark {
		display: grid;
		width: 96px;
		height: 96px;
		flex-shrink: 0;
		border-radius: 50%;
		background: var(--party-muted-control);
		color: var(--party-subtle);
		place-items: center;
	}
	.check {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.cross {
		color: var(--party-danger);
	}
	svg {
		width: 54px;
		height: 54px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.check svg,
	.cross svg {
		stroke-width: 3;
	}
</style>
