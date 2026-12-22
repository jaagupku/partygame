<script lang="ts">
	import { locale, messages } from '#lib/i18n.js';

	/** A big number with its own keys, so the phone keyboard never covers the screen. */
	let {
		value = $bindable(),
		disabled,
		prefix = '',
		suffix = '',
		decimals = true,
		negative = false,
		onenter
	}: {
		value: string | number;
		disabled: boolean;
		prefix?: string;
		suffix?: string;
		decimals?: boolean;
		negative?: boolean;
		onenter?: () => void;
	} = $props();

	const comma = $derived($locale === 'et' ? ',' : '.');
	const text = $derived(String(value));
	const size = $derived(
		Math.min(84, 330 / Math.max(3, (text.length + prefix.length + suffix.length) * 0.62))
	);

	function press(key: string) {
		if (disabled || text.length >= 12) return;
		if (key === comma) {
			if (/[.,]/.test(text)) return;
			value = `${text === '' || text === '-' ? `${text}0` : text}${key}`;
			return;
		}
		// Money stops at cents.
		if (prefix && /[.,]\d{2}$/.test(text)) return;
		value = text === '0' ? key : `${text}${key}`;
	}
	function flipSign() {
		value = text.startsWith('-') ? text.slice(1) : `-${text}`;
	}
</script>

<div class="number" style:font-size={`${size}px`}>
	{#if prefix}<span class:empty={!text}>{prefix}</span>{/if}
	<input
		inputmode="none"
		autocomplete="off"
		aria-label={$messages.phone.answer}
		placeholder="0"
		bind:value
		{disabled}
		style:width={`${Math.max(1, text.length)}ch`}
		onkeydown={(event) => event.key === 'Enter' && onenter?.()}
	/>
	{#if suffix}<small>{suffix}</small>{/if}
</div>
<div class="keys" class:signed={negative}>
	{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as key (key)}
		<button type="button" {disabled} onclick={() => press(key)}>{key}</button>
	{/each}
	<div class="last">
		{#if negative}
			<button type="button" {disabled} aria-label={$messages.phone.minusSign} onclick={flipSign}>
				±
			</button>
		{/if}
		{#if decimals}
			<button type="button" {disabled} onclick={() => press(comma)}>{comma}</button>
		{:else if !negative}<span></span>{/if}
		<button type="button" {disabled} onclick={() => press('0')}>0</button>
		<button
			type="button"
			{disabled}
			aria-label={$messages.phone.erase}
			onclick={() => (value = text.slice(0, -1))}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M9 5h11v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5" />
			</svg>
		</button>
	</div>
</div>

<style>
	.number {
		display: flex;
		min-height: 60px;
		flex: 1;
		align-items: center;
		justify-content: center;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1;
	}
	input {
		max-width: 100%;
		background: transparent;
		color: inherit;
		font: inherit;
		font-variant-numeric: tabular-nums;
		outline: none;
		text-align: center;
	}
	input::placeholder,
	.empty {
		color: var(--party-subtle);
		opacity: 0.5;
	}
	small {
		margin-left: 10px;
		color: var(--party-subtle);
		font-size: 24px;
	}
	.keys {
		display: grid;
		flex-shrink: 0;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.last {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		grid-column: 1 / -1;
		gap: 8px;
	}
	button {
		display: grid;
		height: clamp(42px, 6.6dvh, 58px);
		border-radius: 16px;
		background: var(--party-surface);
		font-size: 28px;
		font-weight: 700;
		place-items: center;
		touch-action: manipulation;
	}
	button:active:enabled {
		background: var(--party-muted-control);
	}
	button:disabled {
		cursor: default;
		opacity: 0.5;
	}
	svg {
		width: 30px;
		height: 30px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
