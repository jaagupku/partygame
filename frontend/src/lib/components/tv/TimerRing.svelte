<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { useCountdown } from './countdown.svelte.js';

	let {
		seconds,
		total,
		paused = false,
		size = 96
	}: { seconds: number; total?: number | null; paused?: boolean; size?: number } = $props();

	const countdown = useCountdown(() => ({ seconds, paused }));
	const left = $derived(countdown.left);
	const text = $derived(
		left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left)
	);
	const LENGTH = 2 * Math.PI * 42;
	// Aim for where the second ends, so the ring is empty exactly when the time is up.
	const share = $derived(
		Math.min(1, Math.max(0, paused ? left : left - 1) / Math.max(1, total ?? seconds))
	);
</script>

<div
	class="countdown"
	class:urgent={left > 0 && left <= 5 && !paused}
	style:--size={`${size}px`}
	role="timer"
	aria-label={`${$messages.timer.timeRemaining}: ${text}`}
>
	<svg viewBox="0 0 96 96" aria-hidden="true">
		<circle cx="48" cy="48" r="42" class="track" />
		<circle
			cx="48"
			cy="48"
			r="42"
			class="left"
			stroke-dasharray={LENGTH}
			stroke-dashoffset={LENGTH * (1 - share)}
			transform="rotate(-90 48 48)"
		/>
	</svg>
	<span class:long={text.length > 3}>{text}</span>
</div>

<style>
	.countdown {
		position: relative;
		width: var(--size);
		height: var(--size);
		flex-shrink: 0;
		--tone: var(--party-primary-ink);
	}
	.urgent {
		--tone: var(--party-danger);
		animation: ring-beat 1s ease-in-out infinite;
	}
	svg {
		width: 100%;
		height: 100%;
	}
	circle {
		fill: none;
		stroke-width: 10;
	}
	.track {
		stroke: var(--party-border);
		fill: color-mix(in srgb, var(--party-bg-a) 60%, transparent);
	}
	.left {
		stroke: var(--tone);
		stroke-linecap: round;
		transition: stroke-dashoffset 1s linear;
	}
	span {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-family: var(--font-display);
		font-size: calc(var(--size) * 0.41);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.long {
		font-size: calc(var(--size) * 0.29);
	}
	@keyframes ring-beat {
		50% {
			transform: scale(1.08);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.urgent {
			animation: none;
		}
		.left {
			transition: none;
		}
	}
</style>
