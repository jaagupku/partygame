<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import FormSection from './FormSection.svelte';
	import NumberField from './NumberField.svelte';
	import Segmented from './Segmented.svelte';
	import {
		getEvaluationDetailsForInputKind,
		getExactTextMaxDistance,
		getInputKindDetails,
		getMapDistanceAnswer,
		getNumberAnswer,
		getNumberToleranceBands,
		getStepHealthIssues,
		getTextAnswer,
		getTextAnswers
	} from './helpers';
	import {
		applyMapScale,
		setEvaluationType,
		setMapAnswer,
		setMapScoringMode,
		type MapScale
	} from './step-edits';

	let { step }: { step: StepDefinition } = $props();

	const type = $derived(step.evaluation.type_);
	const kind = $derived(step.player_input.kind);
	const recommended = $derived(getInputKindDetails()[kind].recommendedEvaluation);
	const choices = $derived(getEvaluationDetailsForInputKind(kind));
	const issues = $derived($messages && getStepHealthIssues(step));
	const missingAnswer = $derived(issues.find((issue) => issue.id === 'missing-answer'));
	const hostNote = $derived(issues.find((issue) => issue.id === 'needs-host'));
	const problem = $derived(missingAnswer ?? issues.find((issue) => issue.id === 'pin-outside'));
	/** These carry their points in the answer itself. */
	const ownPoints = $derived(
		type === 'none' || type === 'multi_select_weighted' || type === 'map_distance'
	);
	const isNumber = $derived(type === 'exact_number' || type === 'closest_number');
	const isTyped = $derived(type === 'exact_text' && kind === 'text');

	const answers = $derived(getTextAnswers(step));
	const numberBands = $derived(getNumberToleranceBands(step));
	const mapAnswer = $derived(type === 'map_distance' ? getMapDistanceAnswer(step) : null);
	const mapBands = $derived(mapAnswer?.bands ?? []);

	function farthest(answer: MapDistanceAnswer | null) {
		return Math.max(
			answer?.zero_distance_m ?? 0,
			answer?.full_credit_distance_m ?? 0,
			...(answer?.bands ?? []).map((band) => band.distance_m)
		);
	}
	// Chosen by hand or by a preset, never while a distance is being typed.
	// svelte-ignore state_referenced_locally
	let unit = $state<'m' | 'km'>(farthest(getMapDistanceAnswer(step)) >= 5000 ? 'km' : 'm');
	const perUnit = $derived(unit === 'km' ? 1000 : 1);

	const whole = (value: number | undefined, least = 0) => Math.max(least, Math.trunc(value ?? 0));

	function setAnswer(index: number, value: string) {
		step.evaluation.answer = answers.map((answer, at) => (at === index ? value : answer));
	}
	function removeAnswer(index: number) {
		const rest = answers.filter((_, at) => at !== index);
		step.evaluation.answer = rest.length ? rest : [''];
	}

	function updateNumberBand(index: number, changes: Partial<NumberToleranceBand>) {
		step.evaluation.number_bands = numberBands.map((band, at) =>
			at === index ? { ...band, ...changes } : band
		);
	}
	function addNumberBand() {
		const last = numberBands.at(-1);
		step.evaluation.number_bands = [
			...numberBands,
			{
				distance: last ? last.distance * 2 : 5,
				points: Math.max(1, step.evaluation.points - numberBands.length - 1),
				label: ''
			}
		];
	}

	function updateMap(changes: Partial<MapDistanceAnswer>) {
		if (mapAnswer) setMapAnswer(step, { ...mapAnswer, ...changes });
	}
	function updateMapBand(index: number, changes: Partial<MapDistanceBand>) {
		updateMap({
			bands: mapBands.map((band, at) => (at === index ? { ...band, ...changes } : band))
		});
	}
	function addMapBand() {
		if (!mapAnswer) return;
		const last = mapBands.at(-1);
		updateMap({
			bands: [
				...mapBands,
				{
					distance_m: last ? last.distance_m * 2 : 1000,
					points: Math.max(1, Math.floor(mapAnswer.max_points / 2)),
					label: ''
				}
			]
		});
	}
	function chooseScale(scale: MapScale) {
		if (!mapAnswer) return;
		applyMapScale(step, mapAnswer, scale);
		unit = scale === 'street' ? 'm' : 'km';
	}
</script>

{#snippet remove(label: string, disabled: boolean, onclick: () => void)}
	<button
		type="button"
		class="ed-btn ghost icon"
		aria-label={label}
		title={label}
		{disabled}
		{onclick}
	>
		<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
	</button>
{/snippet}

{#snippet bandHeader()}
	<div class="band labels" aria-hidden="true">
		<span class="ed-label">{$messages.editor.within}</span>
		<span class="ed-label">{$messages.editor.points}</span>
		<span class="ed-label">{$messages.editor.label}</span>
	</div>
{/snippet}

{#snippet bandLabel(value: string, oninput: (value: string) => void)}
	<input
		class="ed-input"
		{value}
		aria-label={$messages.editor.label}
		placeholder={$messages.editor.optional}
		oninput={(event) => oninput(event.currentTarget.value)}
	/>
{/snippet}

{#snippet addBand(onclick: () => void)}
	<div>
		<button type="button" class="ed-btn ghost" {onclick}>
			<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.band}
		</button>
	</div>
{/snippet}

<FormSection id="scoring" label={$messages.editor.scoring}>
	<div class="choice">
		<Segmented
			grow
			label={$messages.editor.scoring}
			value={type}
			options={choices.map((choice) => ({
				value: choice.type,
				label: choice.label,
				recommended: choices.length > 1 && choice.type === recommended
			}))}
			onselect={(next) => {
				if (next !== type) setEvaluationType(step, next);
			}}
		/>
		{#if !ownPoints}
			<NumberField
				hideLabel
				label={$messages.editor.points}
				width="104px"
				min={0}
				step={1}
				suffix={$messages.phone.pts}
				value={step.evaluation.points}
				oninput={(value) => (step.evaluation.points = whole(value))}
			/>
		{/if}
	</div>

	{#if problem}
		<p class="ed-note wrong">
			<iconify-icon icon="fluent:warning-16-regular"></iconify-icon>{problem.label}
		</p>
	{/if}

	{#if isTyped}
		<div class="ed-field" role="group" aria-label={$messages.editor.acceptedAnswers}>
			<span class="ed-label" aria-hidden="true">{$messages.editor.acceptedAnswers}</span>
			<div class="ed-line">
				{#each answers as answer, index (index)}
					<span class={['answer', { wrong: missingAnswer && index === 0 }]}>
						<input
							type="text"
							value={answer}
							aria-label={$messages.editor.acceptedAnswer(index + 1)}
							placeholder={$messages.editor.answer}
							oninput={(event) => setAnswer(index, event.currentTarget.value)}
						/>
						{#if answers.length > 1}
							<button
								type="button"
								aria-label={$messages.editor.removeAnswer(index + 1)}
								onclick={() => removeAnswer(index)}
							>
								<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
							</button>
						{/if}
					</span>
				{/each}
				<button
					type="button"
					class="ed-btn ghost"
					onclick={() => (step.evaluation.answer = [...answers, ''])}
				>
					<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.answer}
				</button>
			</div>
		</div>
		<div class="typos">
			<NumberField
				label={$messages.editor.allowedTypos}
				width="96px"
				min={0}
				step={1}
				value={getExactTextMaxDistance(step)}
				oninput={(value) => (step.evaluation.max_distance = whole(value))}
			/>
		</div>
	{:else if isNumber}
		<NumberField
			label={$messages.common.correctAnswer}
			width="160px"
			wrong={Boolean(missingAnswer)}
			value={step.evaluation.answer === '' || step.evaluation.answer === null
				? undefined
				: getNumberAnswer(step)}
			oninput={(value) => (step.evaluation.answer = value ?? '')}
		/>
		{#if type === 'closest_number'}
			<div class="bands">
				{#if numberBands.length}{@render bandHeader()}{/if}
				{#each numberBands as band, index (index)}
					<div class="band">
						<NumberField
							hideLabel
							label={$messages.editor.within}
							min={0}
							value={band.distance}
							oninput={(value) => updateNumberBand(index, { distance: value ?? 0 })}
						/>
						<NumberField
							hideLabel
							label={$messages.editor.points}
							min={0}
							step={1}
							suffix={$messages.phone.pts}
							value={band.points}
							oninput={(value) => updateNumberBand(index, { points: whole(value) })}
						/>
						{@render bandLabel(band.label ?? '', (label) => updateNumberBand(index, { label }))}
						{@render remove($messages.editor.removeBand, false, () => {
							step.evaluation.number_bands = numberBands.filter((_, at) => at !== index);
						})}
					</div>
				{/each}
				{@render addBand(addNumberBand)}
			</div>
		{/if}
	{:else if mapAnswer}
		<div class="ed-line">
			<Segmented
				label={$messages.editor.distanceScoring}
				value={mapAnswer.scoring_mode}
				options={[
					{ value: 'bands', label: $messages.editor.bands },
					{ value: 'linear', label: $messages.editor.smooth }
				]}
				onselect={(mode) => setMapScoringMode(step, mapAnswer, mode)}
			/>
			<Segmented
				label={$messages.editor.unit}
				value={unit}
				options={[
					{ value: 'm', label: 'm' },
					{ value: 'km', label: 'km' }
				]}
				onselect={(next) => (unit = next)}
			/>
			<div class="ed-line presets">
				<span class="ed-label">{$messages.editor.presets}</span>
				<button type="button" class="ed-btn" onclick={() => chooseScale('street')}>
					{$messages.editor.street}
				</button>
				<button type="button" class="ed-btn" onclick={() => chooseScale('city')}>
					{$messages.editor.city}
				</button>
				<button type="button" class="ed-btn" onclick={() => chooseScale('country')}>
					{$messages.editor.country}
				</button>
			</div>
		</div>
		<div class="ed-cols">
			<NumberField
				label={$messages.editor.mostPoints}
				min={0}
				step={1}
				suffix={$messages.phone.pts}
				value={mapAnswer.max_points}
				oninput={(value) => updateMap({ max_points: whole(value) })}
			/>
			{#if mapAnswer.scoring_mode === 'linear'}
				<NumberField
					label={$messages.editor.fullPointsWithin}
					min={0}
					suffix={unit}
					value={(mapAnswer.full_credit_distance_m ?? 0) / perUnit}
					oninput={(value) => updateMap({ full_credit_distance_m: (value ?? 0) * perUnit })}
				/>
				<NumberField
					label={$messages.editor.noPointsBeyond}
					min={0}
					suffix={unit}
					value={(mapAnswer.zero_distance_m ?? 50_000) / perUnit}
					oninput={(value) => updateMap({ zero_distance_m: Math.max(1, (value ?? 0) * perUnit) })}
				/>
			{:else}<span class="spacer"></span><span class="spacer"></span>{/if}
		</div>
		{#if mapAnswer.scoring_mode === 'bands'}
			<div class="bands">
				{@render bandHeader()}
				{#each mapBands as band, index (index)}
					<div class="band">
						<NumberField
							hideLabel
							label={$messages.editor.within}
							min={0}
							suffix={unit}
							value={band.distance_m / perUnit}
							oninput={(value) => updateMapBand(index, { distance_m: (value ?? 0) * perUnit })}
						/>
						<NumberField
							hideLabel
							label={$messages.editor.points}
							min={0}
							step={1}
							suffix={$messages.phone.pts}
							value={band.points}
							oninput={(value) => updateMapBand(index, { points: whole(value) })}
						/>
						{@render bandLabel(band.label ?? '', (label) => updateMapBand(index, { label }))}
						{@render remove($messages.editor.removeBand, mapBands.length <= 1, () =>
							updateMap({ bands: mapBands.filter((_, at) => at !== index) })
						)}
					</div>
				{/each}
				{@render addBand(addMapBand)}
			</div>
		{/if}
	{:else if type === 'host_judged'}
		<label class="ed-field">
			<span class="ed-label">{$messages.common.correctAnswer}</span>
			<input
				class="ed-input"
				value={getTextAnswer(step)}
				placeholder={$messages.editor.optional}
				oninput={(event) => (step.evaluation.answer = event.currentTarget.value)}
			/>
		</label>
	{/if}

	{#if hostNote}
		<p class="ed-note caution">
			<iconify-icon icon="fluent:person-16-regular"></iconify-icon>{hostNote.label}
		</p>
	{/if}
</FormSection>

<style>
	.choice {
		display: flex;
		gap: 8px;
	}
	.answer {
		display: flex;
		height: var(--ed-height);
		align-items: center;
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
		padding: 0 4px 0 10px;
	}
	.answer:focus-within {
		border-color: var(--party-primary-ink);
	}
	.answer.wrong {
		border-color: var(--party-danger);
	}
	.answer input {
		min-width: 90px;
		max-width: 22rem;
		height: 100%;
		background: transparent;
		field-sizing: content;
		font-size: 14px;
		outline: none !important;
		padding-right: 6px;
	}
	.answer button {
		display: grid;
		width: 24px;
		height: 24px;
		color: var(--party-subtle);
		place-items: center;
	}
	.presets {
		margin-left: auto;
	}
	.bands {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.band {
		display: grid;
		align-items: center;
		gap: 8px;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.5fr) 32px;
	}
	.labels {
		margin-bottom: -2px;
	}
	@media (max-width: 767px) {
		.answer {
			width: 100%;
		}
		.answer input {
			max-width: none;
			flex: 1;
			font-size: 16px;
		}
		.presets {
			margin-left: 0;
		}
		.spacer {
			display: none;
		}
		.band {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr) 36px;
		}
	}
</style>
