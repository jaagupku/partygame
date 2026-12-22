<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import AnswerTypePicker from './AnswerTypePicker.svelte';
	import FormSection from './FormSection.svelte';
	import InputOptionsEditor from './InputOptionsEditor.svelte';
	import MapAnswerEditor from './MapAnswerEditor.svelte';
	import NumberField from './NumberField.svelte';
	import OrderItemsEditor from './OrderItemsEditor.svelte';
	import { DEFAULT_MAP_CONFIG, getInputKindDetails } from './helpers';
	import { setPlayerInputKind } from './step-edits';

	/** The server refuses longer ones. */
	const REVEAL_NOTE_MAX = 200;

	let { step }: { step: StepDefinition } = $props();

	const kind = $derived(step.player_input.kind);
	const details = $derived(getInputKindDetails()[kind]);
</script>

<FormSection id="answer" label={$messages.editor.answer}>
	<div class={{ 'ed-cols': kind === 'map' }}>
		<AnswerTypePicker {kind} onselect={(next) => setPlayerInputKind(step, next)} />
		{#if kind === 'map'}
			<div class="ed-select">
				<select
					class="ed-input"
					aria-label={$messages.editor.playerMap}
					value={step.player_input.map?.base_layer ?? 'osm'}
					onchange={(event) => {
						step.player_input.map = {
							...(step.player_input.map ?? DEFAULT_MAP_CONFIG),
							base_layer: event.currentTarget.value as MapInputConfig['base_layer']
						};
					}}
				>
					<option value="osm">{$messages.editor.mapWithLabels}</option>
					<option value="light_nolabels">{$messages.editor.mapWithoutLabels}</option>
				</select>
				<iconify-icon icon="fluent:chevron-down-16-filled"></iconify-icon>
			</div>
		{/if}
	</div>

	{#if kind === 'radio' || kind === 'checkbox'}<InputOptionsEditor {step} />
	{:else if kind === 'ordering'}<OrderItemsEditor {step} />
	{:else if kind === 'map'}<MapAnswerEditor {step} />{/if}

	{#if details.usesNumericRange}
		<div class="ed-cols">
			<NumberField
				label={$messages.editor.min}
				value={step.player_input.min_value}
				oninput={(value) => (step.player_input.min_value = value)}
			/>
			<NumberField
				label={$messages.editor.max}
				value={step.player_input.max_value}
				oninput={(value) => (step.player_input.max_value = value)}
			/>
			<NumberField
				label={$messages.editor.stepSize}
				min={0}
				value={step.player_input.step}
				oninput={(value) => (step.player_input.step = value)}
			/>
		</div>
	{/if}

	{#if details.usesPrompt || details.usesPlaceholder}
		<div class="ed-cols">
			{#if details.usesPrompt}
				<label class="ed-field">
					<span class="ed-label">{$messages.editor.prompt}</span>
					<input
						class="ed-input"
						bind:value={step.player_input.prompt}
						placeholder={$messages.editor.optional}
					/>
				</label>
			{/if}
			{#if details.usesPlaceholder}
				<label class="ed-field">
					<span class="ed-label">{$messages.editor.placeholder}</span>
					<input
						class="ed-input"
						bind:value={step.player_input.placeholder}
						placeholder={$messages.editor.optional}
					/>
				</label>
			{/if}
		</div>
	{/if}

	{#if step.evaluation.type_ !== 'none'}
		<label class="ed-field">
			<span class="ed-label">{$messages.editor.revealNote}</span>
			<textarea
				class="ed-input note"
				rows="1"
				maxlength={REVEAL_NOTE_MAX}
				bind:value={step.reveal_note}
				placeholder={$messages.editor.optional}
				onkeydown={(event) => {
					if (event.key === 'Enter') event.preventDefault();
				}}></textarea>
		</label>
	{/if}
</FormSection>

<style>
	.note {
		field-sizing: content;
	}
</style>
