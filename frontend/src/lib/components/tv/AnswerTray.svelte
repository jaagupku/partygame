<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import AnswerFaces from './AnswerFaces.svelte';

	let {
		count = '',
		text,
		...faces
	}: { count?: string; text: string } & Omit<
		ComponentProps<typeof AnswerFaces>,
		'names' | 'size'
	> = $props();
	const crowd = $derived(faces.players.length);
</script>

<div class="tray">
	<p>
		{#if count}<b>{count}</b>{/if}
		{text}
	</p>
	<AnswerFaces {...faces} names={crowd <= 6} size={crowd > 14 ? 52 : 64} />
</div>

<style>
	.tray {
		display: flex;
		height: 112px;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 32px;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 0 32px;
	}
	p {
		flex-shrink: 0;
		font-size: 32px;
		font-weight: 600;
		white-space: nowrap;
	}
	b {
		color: var(--party-primary-ink);
		font-weight: inherit;
	}
</style>
