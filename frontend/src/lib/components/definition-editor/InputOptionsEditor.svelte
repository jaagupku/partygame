<script lang="ts">
	import 'iconify-icon';
	import OptionShape from '#lib/components/phone/OptionShape.svelte';
	import { messages } from '#lib/i18n.js';
	import {
		MAX_OPTIONS,
		MIN_OPTIONS,
		getCheckboxOptionScores,
		getRadioCorrectOption
	} from './helpers';
	import {
		addInputOption,
		removeInputOption,
		setCheckboxOptionPoints,
		setInputOptionValue,
		setRadioCorrectOption
	} from './step-edits';

	let { step }: { step: StepDefinition } = $props();

	const options = $derived(step.player_input.options);
	const marksCorrect = $derived(
		step.player_input.kind === 'radio' && step.evaluation.type_ === 'exact_text'
	);
	const correctIndex = $derived(marksCorrect ? options.indexOf(getRadioCorrectOption(step)) : -1);
	const scores = $derived(
		step.evaluation.type_ === 'multi_select_weighted' ? getCheckboxOptionScores(step) : null
	);
</script>

<div class="options">
	{#each options as option, index (index)}
		{@const correct = marksCorrect ? index === correctIndex : (scores?.[index].points ?? 0) > 0}
		<div class={['option', { correct }]}>
			<OptionShape {index} size={26} />
			<input
				type="text"
				value={option}
				aria-label={$messages.editor.optionName(index + 1)}
				placeholder={$messages.editor.optionName(index + 1)}
				oninput={(event) => setInputOptionValue(step, index, event.currentTarget.value)}
			/>
			{#if marksCorrect}
				<button
					type="button"
					class="mark"
					aria-pressed={correct}
					disabled={!option.trim()}
					aria-label={$messages.editor.markCorrect(index + 1)}
					title={$messages.editor.markCorrect(index + 1)}
					onclick={() => setRadioCorrectOption(step, option)}
				>
					{#if correct}<iconify-icon icon="fluent:checkmark-16-filled"></iconify-icon>{/if}
				</button>
			{:else if scores}
				<input
					class={['points', { minus: scores[index].points < 0 }]}
					type="number"
					step="1"
					value={scores[index].points}
					aria-label={$messages.editor.optionPoints(index + 1)}
					oninput={(event) =>
						setCheckboxOptionPoints(step, index, Number(event.currentTarget.value || 0))}
				/>
			{/if}
			<button
				type="button"
				class="ed-btn ghost small icon"
				disabled={options.length <= MIN_OPTIONS}
				aria-label={$messages.editor.removeOption(index + 1)}
				title={$messages.editor.removeOption(index + 1)}
				onclick={() => removeInputOption(step, index)}
			>
				<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
			</button>
		</div>
	{/each}
</div>
<div class="ed-line">
	<button
		type="button"
		class="ed-btn ghost"
		disabled={options.length >= MAX_OPTIONS}
		onclick={() => addInputOption(step)}
	>
		<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.option}
	</button>
	<span class="ed-label">{$messages.editor.countOf(options.length, MAX_OPTIONS)}</span>
</div>

<style>
	.options {
		display: grid;
		gap: 8px;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
	}
	.option {
		display: flex;
		min-width: 0;
		height: calc(var(--ed-height) + 2px);
		align-items: center;
		gap: 8px;
		border: 1px solid var(--ed-edge);
		border-radius: 9px;
		background: var(--ed-field);
		padding: 0 4px;
	}
	.option:focus-within,
	.correct {
		border-color: var(--party-primary-ink);
	}
	input {
		min-width: 0;
		height: 100%;
		flex: 1;
		background: transparent;
		font-size: 14px;
		outline: none !important;
	}
	.points {
		width: 60px;
		height: 24px;
		flex: none;
		border-radius: 6px;
		background: var(--ed-control);
		font-weight: 600;
		padding: 0 8px;
		text-align: right;
	}
	.correct .points {
		color: var(--party-primary-ink);
	}
	.minus {
		color: var(--party-danger);
	}
	.mark {
		display: grid;
		width: 22px;
		height: 22px;
		flex-shrink: 0;
		border: 1.5px solid var(--ed-edge);
		border-radius: 50%;
		place-items: center;
	}
	.mark:hover {
		border-color: var(--party-primary-ink);
	}
	.mark[aria-pressed='true'] {
		border-color: transparent;
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	@media (max-width: 767px) {
		input {
			font-size: 16px;
		}
		.mark {
			width: 28px;
			height: 28px;
		}
	}
</style>
