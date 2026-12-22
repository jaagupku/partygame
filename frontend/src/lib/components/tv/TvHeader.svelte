<script lang="ts">
	import type { Snippet } from 'svelte';
	import { messages } from '#lib/i18n.js';
	import TimerRing from './TimerRing.svelte';

	let {
		label = '',
		step = '',
		number = 0,
		total = 0,
		seconds,
		duration,
		paused = false,
		pill = '',
		aside
	}: {
		label?: string;
		/** Plain position text; replaces the question dots. */
		step?: string;
		number?: number;
		total?: number;
		seconds?: number;
		duration?: number | null;
		paused?: boolean;
		/** Takes the timer's place, e.g. on reveals. */
		pill?: string;
		aside?: Snippet;
	} = $props();
</script>

<header>
	<div class="where">
		{#if label}<p class="label">{label}</p>{/if}
		{#if total > 1 && total <= 15}
			<div class="dots" aria-hidden="true">
				{#each { length: total } as _, i (i)}
					<i class:past={i + 1 < number} class:now={i + 1 === number}></i>
				{/each}
			</div>
		{/if}
		{#if step || total > 1}
			<p class="step">{step || $messages.tv.questionOf(number, total)}</p>
		{/if}
	</div>
	<div class="aside">
		{@render aside?.()}
		{#if pill}
			<p class="pill">{pill}</p>
		{:else if seconds !== undefined}
			<TimerRing {seconds} total={duration} {paused} />
		{/if}
	</div>
</header>

<style>
	header,
	.where,
	.aside,
	.dots {
		display: flex;
		align-items: center;
	}
	header {
		flex-shrink: 0;
		justify-content: space-between;
		height: 96px;
	}
	.where {
		gap: 24px;
	}
	.aside {
		gap: 36px;
	}
	.label {
		max-width: 900px;
		overflow: hidden;
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dots {
		gap: 10px;
	}
	i {
		width: 40px;
		height: 10px;
		border-radius: 999px;
		background: var(--party-border);
	}
	.past {
		background: color-mix(in srgb, var(--party-subtle) 60%, var(--party-bg-a));
	}
	.now {
		background: var(--party-primary-ink);
	}
	.step {
		font-size: 28px;
		color: var(--party-subtle);
	}
	.pill {
		border-radius: 999px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		padding: 12px 28px;
		font-size: 30px;
		font-weight: 700;
	}
</style>
