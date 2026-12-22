<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { fitText } from '#lib/stage/fit-text.js';

	let { round }: { round: RuntimeRoundState } = $props();
	const label = $derived($messages.gameplay.roundNumber(round.number));
	const title = $derived(round.title?.trim() || label);
	const size = $derived(
		fitText([title], { width: 1500, height: 640, maxLines: 3 }, [200, 170, 144, 120, 100, 80])
	);
</script>

{#key round.id}
	<div class="intro" aria-live="polite" aria-atomic="true">
		<p class="number" aria-hidden="true">{round.number}</p>
		<div class="text">
			{#if round.total > 1}
				<p>
					{title === label
						? $messages.tv.countOf(round.number, round.total)
						: $messages.tv.roundOf(round.number, round.total)}
				</p>
			{/if}
			<h1 style:font-size={`${size}px`}>{title}</h1>
		</div>
	</div>
{/key}

<style>
	.intro {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.number {
		position: absolute;
		top: 50%;
		right: -40px;
		font-family: var(--font-display);
		font-size: 1100px;
		font-weight: 700;
		line-height: 0.8;
		opacity: 0.1;
		transform: translateY(-50%);
		animation: number-in 900ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.text {
		position: relative;
		display: flex;
		height: 100%;
		flex-direction: column;
		justify-content: center;
		gap: 24px;
		padding: 0 128px;
	}
	.text p {
		font-family: var(--font-display);
		font-size: 56px;
		font-weight: 700;
		animation: text-in 420ms ease both;
	}
	h1 {
		max-width: 1560px;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
		animation: text-in 520ms 120ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	@keyframes number-in {
		from {
			opacity: 0;
			transform: translate(200px, -50%);
		}
	}
	@keyframes text-in {
		from {
			opacity: 0;
			transform: translateY(60px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.number,
		.text p,
		h1 {
			animation: none;
		}
	}
</style>
