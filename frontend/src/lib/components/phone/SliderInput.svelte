<script lang="ts">
	import { locale, messages } from '#lib/i18n.js';

	let {
		value = $bindable(),
		min,
		max,
		step,
		disabled
	}: {
		value: string | number;
		min: number;
		max: number;
		step: number;
		disabled: boolean;
	} = $props();

	const number = $derived(Number(value));
	const share = $derived(max > min ? ((number - min) / (max - min)) * 100 : 0);
	const decimals = $derived(String(step).split('.')[1]?.length ?? 0);
	const label = (amount: number) =>
		amount.toLocaleString($locale, { maximumFractionDigits: 6, useGrouping: max >= 10000 });
	const text = $derived(label(number));
	// Sized for the longest value the slider can reach, so it does not jump while dragging.
	const chars = $derived(
		Math.max(label(min).length, label(max).length) + (decimals ? decimals + 1 : 0)
	);

	function nudge(direction: -1 | 1) {
		value = Number(Math.min(max, Math.max(min, number + direction * step)).toFixed(decimals));
	}
</script>

<div class="slider">
	<div class="row">
		<button
			type="button"
			disabled={disabled || number <= min}
			aria-label={$messages.phone.less}
			onclick={() => nudge(-1)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
		</button>
		<div class="value">
			<output style:--chars={Math.max(chars, text.length)}>{text}</output>
		</div>
		<button
			type="button"
			disabled={disabled || number >= max}
			aria-label={$messages.phone.more}
			onclick={() => nudge(1)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
		</button>
	</div>
	<div>
		<input
			type="range"
			{min}
			{max}
			{step}
			bind:value
			{disabled}
			aria-label={$messages.phone.answer}
			style:--share={`${share}%`}
		/>
		<div class="ends"><span>{label(min)}</span><span>{label(max)}</span></div>
	</div>
</div>

<style>
	.slider {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		justify-content: center;
		gap: 24px;
	}
	.row,
	.ends {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	button {
		display: grid;
		width: 76px;
		height: 76px;
		flex-shrink: 0;
		border-radius: 50%;
		background: var(--party-surface);
		place-items: center;
	}
	button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	svg {
		width: 32px;
		height: 32px;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
	}
	.value {
		min-width: 0;
		flex: 1;
		container-type: inline-size;
		text-align: center;
	}
	output {
		font-size: min(112px, calc(100cqw / (var(--chars) * 0.65)));
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
	}
	input {
		width: 100%;
		height: 48px;
		appearance: none;
		background: transparent;
		cursor: pointer;
	}
	input::-webkit-slider-runnable-track {
		height: 12px;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			var(--party-primary-ink) var(--share),
			var(--party-border) var(--share)
		);
	}
	input::-moz-range-track {
		height: 12px;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			var(--party-primary-ink) var(--share),
			var(--party-border) var(--share)
		);
	}
	input::-webkit-slider-thumb {
		width: 36px;
		height: 36px;
		margin-top: -12px;
		border-radius: 50%;
		appearance: none;
		background: var(--party-ink);
		box-shadow: 0 2px 8px var(--party-shadow);
	}
	input::-moz-range-thumb {
		width: 36px;
		height: 36px;
		border: 0;
		border-radius: 50%;
		background: var(--party-ink);
		box-shadow: 0 2px 8px var(--party-shadow);
	}
	.ends {
		color: var(--party-subtle);
		font-size: 14px;
	}
</style>
