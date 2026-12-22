<script lang="ts">
	import { messages } from '#lib/i18n.js';

	let { timer }: { timer: RuntimeStepState['timer'] } = $props();
	let remaining = $state(0);

	$effect(() => {
		const deadline = timer.ends_at;
		const duration = timer.seconds ?? 0;
		if (deadline == null || duration <= 0) {
			remaining = 0;
			return;
		}
		let frame: number;
		const update = () => {
			remaining = Math.max(0, deadline - Date.now() / 1000);
			if (remaining > 0) frame = requestAnimationFrame(update);
		};
		update();
		return () => cancelAnimationFrame(frame);
	});

	const progress = $derived(Math.min(1, remaining / Math.max(timer.seconds ?? 0, 1)));
</script>

{#if remaining > 0}
	<div class="track" role="img" aria-label={$messages.phone.timeLeft}>
		<div class="bar" class:danger={remaining <= 5} style:width={`${progress * 100}%`}></div>
	</div>
{/if}

<style>
	.track {
		height: 6px;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 999px;
		background: var(--party-border);
	}
	.bar {
		height: 100%;
		border-radius: 999px;
		background: var(--party-primary-ink);
	}
	.danger {
		background: var(--party-danger);
	}
</style>
