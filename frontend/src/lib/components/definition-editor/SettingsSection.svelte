<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import FormSection from './FormSection.svelte';
	import NumberField from './NumberField.svelte';
	import Switch from './Switch.svelte';
	import { DEFAULT_TIMER_SECONDS } from './helpers';

	let { step }: { step: StepDefinition } = $props();

	/** Emptying the field to type another number must not switch the timer off. */
	let typing = $state(false);
	const hasTimer = $derived(typing || (step.timer.seconds ?? null) !== null);

	function setTimer(on: boolean) {
		typing = false;
		step.timer.seconds = on ? DEFAULT_TIMER_SECONDS : undefined;
		if (!on) step.timer.enforced = false;
	}
</script>

<FormSection id="timer" label={$messages.editor.timer}>
	<div class="ed-line switches">
		<Switch label={$messages.editor.timer} checked={hasTimer} onchange={setTimer} />
		{#if hasTimer}
			<NumberField
				hideLabel
				label={$messages.editor.timerSeconds}
				width="96px"
				min={0}
				step={1}
				suffix={$messages.editor.seconds}
				value={step.timer.seconds}
				oninput={(value) => {
					typing = true;
					step.timer.seconds = value;
				}}
			/>
			<Switch label={$messages.editor.closeAtZero} bind:checked={step.timer.enforced} />
		{/if}
	</div>
</FormSection>

<FormSection id="host" label={$messages.common.host}>
	<div class="ed-line switches">
		<Switch
			label={$messages.editor.revealAnswers}
			bind:checked={step.host_behavior.reveal_answers}
		/>
		<Switch
			label={$messages.editor.showSubmissions}
			bind:checked={step.host_behavior.show_submissions}
		/>
		<Switch
			label={$messages.editor.customPoints}
			bind:checked={step.host_behavior.allow_custom_points}
		/>
	</div>
</FormSection>

<style>
	.switches {
		gap: 6px 18px;
	}
</style>
