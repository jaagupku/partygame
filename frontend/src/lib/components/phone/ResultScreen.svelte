<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { COUNT_UP_DELAY_MS, COUNT_UP_MS } from '#lib/components/guessing/guess-reveal.js';
	import { productView } from '#lib/components/tv/product-view.js';
	import { plainAnswer } from '#lib/components/tv/step-view.js';
	import { locale, messages } from '#lib/i18n.js';
	import { formatRevealValue } from '#lib/reveal-format.js';
	import AnswerCard from './AnswerCard.svelte';
	import PhoneMessage from './PhoneMessage.svelte';

	let {
		step,
		playerId,
		result,
		revealedAnswer,
		place,
		placeBefore,
		live = false
	}: {
		step: RuntimeStepState;
		playerId: string;
		result?: StepResult;
		revealedAnswer?: RevealedAnswer;
		place?: number;
		placeBefore?: number;
		/** The TV is counting up to the answer right now, so the phone must not tell it first. */
		live?: boolean;
	} = $props();
	let holding = $state(untrack(() => live));
	onMount(() => {
		const timer = setTimeout(() => (holding = false), COUNT_UP_DELAY_MS + COUNT_UP_MS);
		return () => clearTimeout(timer);
	});

	const product = $derived(
		step.price_mode || step.calorie_mode ? productView(step, true, $messages, $locale) : null
	);
	const points = $derived(
		product ? product.results.find((entry) => entry.id === playerId)?.points : result?.points
	);
	const rightAnswer = $derived.by<{ text: string; index?: number } | null>(() => {
		if (product) {
			if (!product.compare) {
				const value = product.products[0]?.value;
				return value === undefined
					? null
					: { text: `${product.format(value)} ${product.unit}`.trim() };
			}
			const index = product.products.findIndex((item) => item.id === product.winner);
			return index < 0 ? null : { text: product.products[index].title, index };
		}
		const value = revealedAnswer?.value;
		if (step.input_kind === 'radio') {
			const index = step.input_options.indexOf(String(value ?? ''));
			return index < 0 ? null : { text: step.input_options[index], index };
		}
		return ['text', 'number', 'buzzer'].includes(step.input_kind) && plainAnswer(step, value)
			? { text: formatRevealValue(value) }
			: null;
	});
	const moved = $derived(place !== undefined && placeBefore !== undefined && place !== placeBefore);
	const change = $derived(
		points == null || points === 0
			? ''
			: `${points > 0 ? '+' : '−'}${Math.abs(points).toLocaleString($locale)}`
	);
</script>

{#if holding || points == null}
	<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
{:else if points > 0}
	<PhoneMessage>
		<p class="gain">{change}</p>
		{#if moved && place && placeBefore}
			<div class="moved">
				<span>{$messages.phone.place(placeBefore)}</span>
				<svg viewBox="0 0 24 24" role="img" aria-label={$messages.phone.movedTo}>
					<path d="M5 12h14M13 6l6 6-6 6" />
				</svg>
				<b>{$messages.phone.place(place)}</b>
			</div>
		{/if}
	</PhoneMessage>
{:else}
	<PhoneMessage mark="cross" title={$messages.phone.notThisTime}>
		{#if change}<p class="gain loss">{change}</p>{/if}
		{#if rightAnswer}<AnswerCard {...rightAnswer} check />{/if}
	</PhoneMessage>
{/if}

<style>
	.gain {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 104px;
		font-weight: 700;
		line-height: 1;
		animation: gain-in 420ms cubic-bezier(0.2, 0.9, 0.2, 1.3) both;
	}
	.loss {
		color: var(--party-danger);
		font-size: 56px;
	}
	.moved {
		display: flex;
		align-items: center;
		gap: 14px;
		font-family: var(--font-display);
	}
	.moved span {
		color: var(--party-subtle);
		font-size: 30px;
		font-weight: 700;
	}
	.moved b {
		font-size: 44px;
	}
	svg {
		width: 34px;
		height: 34px;
		fill: none;
		stroke: var(--party-primary-ink);
		stroke-width: 2.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	@keyframes gain-in {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gain {
			animation: none;
		}
	}
</style>
