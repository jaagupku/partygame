<script lang="ts">
	import CalorieReveal from '#lib/components/calories/CalorieReveal.svelte';
	import ProductCard from '#lib/components/prices/ProductCard.svelte';
	import PriceReveal from '#lib/components/prices/PriceReveal.svelte';
	import PriceTransition from '#lib/presentation/price/PriceTransition.svelte';
	import { getDrawingVoteRubric } from '#lib/drawing-vote.js';
	import { messages } from '#lib/i18n.js';
	import { onMount } from 'svelte';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import DrawingInput from '#lib/components/DrawingInput.svelte';
	import { triggerBuzzerHapticPulse } from '#lib/haptics.js';
	import MapPointEditor from '#lib/components/MapPointEditor.svelte';
	import OrderingList from '#lib/components/OrderingList.svelte';
	import { showErrorToast } from '#lib/toast-store.js';

	interface PlayerInputPanelProps {
		activeStep?: RuntimeStepState;
		baseInputDisabled: boolean;
		buzzerActive: boolean;
		canContinueHostlessInfoSlide: boolean;
		disabledBuzzerPlayerIds: string[];
		displayPhase: string;
		drawingItems: DrawingVoteItem[];
		ownDrawingId?: string;
		drawingVotedPlayerIds: string[];
		hasSubmitted: boolean;
		playerId: string;
		showPriceReady?: boolean;
		priceReady?: boolean;
		priceRevealRemainingSeconds?: number;
		priceRevealSpeed?: number;
		priceRevealReceivedAt?: number;
		onTogglePriceReady?: () => void;
		submissionError?: SubmissionRejectedReason;
		mode?: 'live' | 'preview';
		onContinueInfoSlide: () => void;
		onSubmitAnswer: (value: unknown) => void;
		onSubmitDrawingVote: (drawingId: string) => void;
	}

	let {
		activeStep,
		baseInputDisabled,
		buzzerActive,
		canContinueHostlessInfoSlide,
		disabledBuzzerPlayerIds,
		displayPhase,
		drawingItems,
		ownDrawingId,
		drawingVotedPlayerIds,
		hasSubmitted,
		playerId,
		showPriceReady = false,
		priceReady = false,
		priceRevealRemainingSeconds,
		priceRevealSpeed = 1,
		priceRevealReceivedAt = 0,
		onTogglePriceReady,
		submissionError,
		mode = 'live',
		onContinueInfoSlide,
		onSubmitAnswer,
		onSubmitDrawingVote
	}: PlayerInputPanelProps = $props();

	// The correct number counts up only on a reveal that follows the live question.
	let questionSeenFor = $state<string>();
	$effect(() => {
		if (activeStep && displayPhase !== 'answer_reveal') questionSeenFor = activeStep.id;
	});
	const animateReveal = $derived(mode === 'live' && questionSeenFor === activeStep?.id);

	let answerValue = $state<string | number>('');
	let orderingItems = $state<string[]>([]);
	let selectedRadioOption = $state<string | null>(null);
	let selectedCheckboxOptions = $state<string[]>([]);
	let selectedMapPoint = $state<MapPoint | null>(null);
	let selectedDrawingVoteId = $state<string | undefined>(undefined);
	let orderingStepId = $state<string | undefined>(undefined);
	let inputStepId = $state<string | undefined>(undefined);
	let inputStartedAt = $state<number | undefined>(undefined);
	let pendingSubmissionStepId = $state<string | undefined>(undefined);
	let drawingInput = $state<{ getDraftSubmission: () => DrawingSubmission | undefined } | null>(
		null
	);
	let lastSubmissionToastKey = $state('');
	let clockSeconds = $state(Date.now() / 1000);

	onMount(() => {
		const interval = window.setInterval(() => (clockSeconds = Date.now() / 1000), 100);
		return () => window.clearInterval(interval);
	});

	const priceRevealSecondsLeft = $derived(
		Math.max(
			0,
			(priceRevealRemainingSeconds ?? 0) -
				Math.max(0, clockSeconds - priceRevealReceivedAt) * priceRevealSpeed
		)
	);
	const productMode = $derived(activeStep?.calorie_mode ?? activeStep?.price_mode);
	const products = $derived(
		activeStep?.calorie_products?.length
			? activeStep.calorie_products
			: (activeStep?.price_products ?? [])
	);
	const productCopy = $derived(
		activeStep?.calorie_mode
			? { ...$messages.priceGame, ...$messages.calorieGame }
			: $messages.priceGame
	);
	const validPrice = $derived(
		activeStep?.calorie_mode
			? /^\d+$/.test(String(answerValue)) && Number(answerValue) <= 1000000
			: /^\d+(?:[.,]\d{1,2})?$/.test(String(answerValue))
	);
	const canReviseAnswer = $derived(Boolean(productMode) || activeStep?.input_kind === 'radio');
	const inputDisabled = $derived(
		baseInputDisabled ||
			Boolean(activeStep?.price_transition) ||
			(!canReviseAnswer && pendingSubmissionStepId === activeStep?.id)
	);
	const buzzerLockedOut = $derived(disabledBuzzerPlayerIds.includes(playerId));
	const useNumberSlider = $derived(hasConfiguredNumberSlider(activeStep));
	const drawingVoteSubmitted = $derived(drawingVotedPlayerIds.includes(playerId));
	const visibleDrawingItems = $derived(drawingItems.filter((item) => item.id !== ownDrawingId));
	const drawingVoteRubric = $derived(getDrawingVoteRubric(activeStep));
	const drawingResetKey = $derived(
		activeStep ? `${activeStep.id}:${activeStep.timer.started_at ?? 'not-started'}` : ''
	);
	const previewMode = $derived(mode === 'preview');
	const drawingVoteDisabled = $derived(baseInputDisabled || previewMode);

	$effect(() => {
		const step = activeStep;
		const startedAt = step?.timer.started_at;
		if (step?.id !== inputStepId || (startedAt != null && startedAt !== inputStartedAt)) {
			answerValue = hasConfiguredNumberSlider(step) ? step.slider_min : '';
			selectedRadioOption = null;
			selectedCheckboxOptions = [];
			selectedMapPoint = null;
			selectedDrawingVoteId = undefined;
			inputStepId = step?.id;
			inputStartedAt = startedAt;
			orderingStepId = undefined;
			lastSubmissionToastKey = '';
			pendingSubmissionStepId = undefined;
		}
		if (step?.input_kind !== 'ordering') {
			orderingItems = [];
			orderingStepId = undefined;
			return;
		}
		if (orderingStepId === step.id) {
			return;
		}
		orderingStepId = step.id;
		orderingItems = [...step.input_options];
	});

	$effect(() => {
		if (hasSubmitted) {
			pendingSubmissionStepId = undefined;
		}
	});

	$effect(() => {
		if (submissionError) {
			pendingSubmissionStepId = undefined;
			const toastKey = `${activeStep?.id ?? 'unknown'}:${submissionError}`;
			if (toastKey !== lastSubmissionToastKey) {
				lastSubmissionToastKey = toastKey;
				showErrorToast($messages.gameplay.submissionRejected[submissionError]);
			}
		}
	});

	function submitAnswer() {
		const step = activeStep;
		if (!step || inputDisabled || previewMode) {
			return;
		}
		const value = buildDraftSubmission({ requireMeaningful: false });
		if (value === undefined) {
			return;
		}

		pendingSubmissionStepId = step.id;
		onSubmitAnswer(value);
	}

	function buildDraftSubmission({
		requireMeaningful
	}: {
		requireMeaningful: boolean;
	}): unknown | undefined {
		const step = activeStep;
		if (!step) {
			return undefined;
		}
		if (step.input_kind === 'number') {
			if (step.calorie_mode || step.price_mode)
				return validPrice ? String(answerValue).replace(',', '.') : undefined;
			return Number(answerValue);
		}
		if (step.input_kind === 'ordering') {
			return orderingItems;
		}
		if (step.input_kind === 'radio') {
			return selectedRadioOption ?? undefined;
		}
		if (step.input_kind === 'checkbox') {
			return selectedCheckboxOptions.length > 0 ? selectedCheckboxOptions : undefined;
		}
		if (step.input_kind === 'map') {
			return selectedMapPoint ?? undefined;
		}
		if (step.input_kind === 'drawing') {
			return drawingInput?.getDraftSubmission();
		}
		if (step.input_kind === 'text') {
			const value = String(answerValue);
			return requireMeaningful && value.length === 0 ? '' : value;
		}
		return undefined;
	}

	export function autosubmitDraft(stepId: string): boolean {
		const step = activeStep;
		if (
			!step ||
			step.id !== stepId ||
			Boolean(step.calorie_mode || step.price_mode) ||
			inputDisabled ||
			previewMode ||
			hasSubmitted ||
			pendingSubmissionStepId === step.id
		) {
			return false;
		}
		const value = buildDraftSubmission({ requireMeaningful: true });
		if (value === undefined) {
			return false;
		}
		pendingSubmissionStepId = step.id;
		onSubmitAnswer(value);
		return true;
	}

	function buzz() {
		if (inputDisabled || previewMode || buzzerLockedOut || !buzzerActive) {
			return;
		}
		triggerBuzzerHapticPulse();
		pendingSubmissionStepId = activeStep?.id;
		onSubmitAnswer('buzz');
	}

	function submitDrawing(drawing: DrawingSubmission) {
		const step = activeStep;
		if (!step || inputDisabled || previewMode) {
			return;
		}
		pendingSubmissionStepId = step.id;
		onSubmitAnswer(drawing);
	}

	function submitRadioOption(option: string) {
		if (inputDisabled) return;
		selectedRadioOption = option;
		answerValue = option;
		if (!previewMode) {
			submitAnswer();
		}
	}

	function toggleCheckboxOption(option: string) {
		if (selectedCheckboxOptions.includes(option)) {
			selectedCheckboxOptions = selectedCheckboxOptions.filter((entry) => entry !== option);
			return;
		}
		selectedCheckboxOptions = [...selectedCheckboxOptions, option];
	}

	function hasConfiguredNumberSlider(
		step: RuntimeStepState | undefined
	): step is RuntimeStepState & { slider_min: number; slider_max: number; slider_step: number } {
		return (
			step?.input_kind === 'number' &&
			step.slider_min !== undefined &&
			step.slider_min !== null &&
			step.slider_max !== undefined &&
			step.slider_max !== null &&
			step.slider_step !== undefined &&
			step.slider_step !== null
		);
	}

	function submitDrawingVote(drawingId: string) {
		if (drawingVoteDisabled) {
			return;
		}
		selectedDrawingVoteId = drawingId;
		onSubmitDrawingVote(drawingId);
	}
</script>

{#if activeStep && productMode}
	<section
		class="card controller-compact-card stack-md"
		class:price-checkout-entry={Boolean(activeStep.price_mode)}
	>
		<h2 class="label-title text-2xl">{productCopy[productMode]}</h2>
		{#if productMode === 'compare'}
			<p>{productCopy.choose}</p>
			<p class="theme-text-muted text-sm">{$messages.gameplay.canChangeChoice}</p>
			<PriceTransition
				{products}
				stepId={activeStep.id}
				transition={activeStep.price_transition}
				phone
			>
				<div class="grid gap-3 sm:grid-cols-2">
					{#each products as product}
						<button
							class={`theme-surface rounded-xl border p-3 text-left ${selectedRadioOption === product.id ? 'ring-2 ring-sky-500' : ''}`}
							disabled={inputDisabled || displayPhase === 'answer_reveal'}
							onclick={() => submitRadioOption(product.id)}
							aria-pressed={selectedRadioOption === product.id}
						>
							<ProductCard {product} />
						</button>
					{/each}
				</div>
			</PriceTransition>
		{:else}
			<PriceTransition
				{products}
				stepId={activeStep.id}
				transition={activeStep.price_transition}
				phone
			>
				{#each products as product}<ProductCard {product} />{/each}
			</PriceTransition>
			{#if displayPhase !== 'answer_reveal'}
				<p class="theme-text-muted text-sm">{productCopy.submitHint}</p>
				<label class="input-wrap">
					<span class="label-title">{productCopy.priceLabel}</span><input
						class="input"
						inputmode={activeStep?.calorie_mode ? 'numeric' : 'decimal'}
						bind:value={answerValue}
						disabled={inputDisabled}
						placeholder={productCopy.priceLabel}
					/>
				</label>
				{#if answerValue !== '' && !validPrice}<p role="status">
						{productCopy.invalidPrice}
					</p>{/if}
				<button
					type="button"
					class="btn btn-primary"
					disabled={inputDisabled || previewMode || !validPrice}
					onclick={submitAnswer}
				>
					{productCopy.submit}
				</button>
			{/if}
		{/if}
		{#if hasSubmitted && displayPhase !== 'answer_reveal'}<p role="status">
				{$messages.gameplay.answerSubmitted}
			</p>{/if}
		{#if activeStep.calorie_mode}<CalorieReveal
				step={activeStep}
				{playerId}
				showCoach={false}
				animate={animateReveal}
			/>{:else}<PriceReveal step={activeStep} animate={animateReveal} />{/if}
		{#if showPriceReady && displayPhase === 'answer_reveal' && priceRevealRemainingSeconds !== undefined}
			<p class="theme-text-muted text-sm">
				{$messages.priceGame.revealRemaining}: {Math.ceil(priceRevealSecondsLeft)}
				{$messages.priceGame.secondsShort}
				({priceRevealSpeed.toFixed(2)}×)
			</p>
			<button
				type="button"
				class={priceReady ? 'btn btn-ghost' : 'btn btn-primary'}
				aria-pressed={priceReady}
				disabled={previewMode || priceRevealSecondsLeft <= 0 || !onTogglePriceReady}
				onclick={() => onTogglePriceReady?.()}
			>
				{priceReady ? $messages.priceGame.notReady : $messages.priceGame.ready}
			</button>
		{/if}
	</section>
{:else if activeStep?.input_kind === 'drawing' && activeStep.evaluation_type === 'favorite_vote' && displayPhase === 'drawing_vote' && drawingItems.length > 0}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.voteForFavoriteDrawing}</h2>
		<p class="theme-text-muted text-sm">
			{drawingVoteSubmitted
				? $messages.gameplay.drawingVoteSubmitted
				: $messages.gameplay.pickFavoriteDrawing}
		</p>
		{#if drawingVoteRubric}
			<div class="theme-soft-primary rounded-xl border px-4 py-3">
				<p class="text-xs font-black uppercase tracking-wide">
					{$messages.gameplay.drawingVoteRubric}
				</p>
				<p class="theme-text mt-1 text-sm font-bold leading-snug">{drawingVoteRubric}</p>
			</div>
		{/if}
		{#if visibleDrawingItems.length > 0}
			<div class="drawing-vote-grid">
				{#each visibleDrawingItems as item (item.id)}
					<button
						type="button"
						class={`drawing-vote-card ${selectedDrawingVoteId === item.id ? 'drawing-vote-card-selected' : ''}`}
						disabled={drawingVoteDisabled}
						aria-pressed={selectedDrawingVoteId === item.id}
						onclick={() => submitDrawingVote(item.id)}
					>
						<DrawingDisplay drawing={item.value} />
						<span>{item.label}</span>
					</button>
				{/each}
			</div>
		{:else}
			<p class="theme-surface-muted rounded-2xl border px-4 py-3 text-sm font-semibold">
				{$messages.gameplay.noOtherDrawingsToVote}
			</p>
		{/if}
	</section>
{:else if activeStep?.input_kind === 'drawing' && displayPhase === 'answer_reveal'}
	<section class="card controller-compact-card drawing-answer-card stack-md text-center">
		<h2 class="label-title text-2xl">{$messages.gameplay.drawingResults}</h2>
		<p class="theme-text-muted text-sm">{$messages.gameplay.drawingResultsOnMainScreen}</p>
	</section>
{:else if activeStep?.input_kind === 'buzzer'}
	<section class="card controller-compact-card stack-md text-center">
		<h2 class="label-title text-2xl">{$messages.gameplay.buzzer}</h2>
		<p>
			{inputDisabled
				? hasSubmitted
					? $messages.gameplay.answerReceivedWaiting
					: $messages.gameplay.stepClosed
				: buzzerLockedOut
					? $messages.gameplay.buzzerChanceUsed
					: buzzerActive
						? $messages.gameplay.buzzNow
						: $messages.gameplay.waitForHost}
		</p>
		<button
			type="button"
			disabled={inputDisabled || previewMode || !buzzerActive || buzzerLockedOut}
			class="btn btn-accent text-4xl"
			onclick={buzz}
		>
			{$messages.gameplay.buzzer}
		</button>
	</section>
{:else if activeStep?.input_kind === 'text'}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.yourAnswer}</h2>
		{#if inputDisabled}
			<p class="theme-text-muted text-sm">
				{hasSubmitted
					? $messages.gameplay.answerSubmitted
					: $messages.gameplay.stepClosedAnswersDisabled}
			</p>
		{/if}
		<button
			type="button"
			class="btn btn-primary"
			onclick={submitAnswer}
			disabled={inputDisabled || previewMode}
		>
			{$messages.gameplay.submitAnswer}
		</button>
		<input
			class="input"
			type="text"
			bind:value={answerValue}
			disabled={inputDisabled}
			placeholder={activeStep?.input_placeholder ?? $messages.gameplay.typeYourAnswer}
		/>
	</section>
{:else if activeStep?.input_kind === 'number'}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.yourAnswer}</h2>
		{#if inputDisabled}
			<p class="theme-text-muted text-sm">
				{hasSubmitted
					? $messages.gameplay.answerSubmitted
					: $messages.gameplay.stepClosedAnswersDisabled}
			</p>
		{/if}
		<button
			type="button"
			class="btn btn-primary"
			onclick={submitAnswer}
			disabled={inputDisabled || previewMode}
		>
			{$messages.gameplay.submitAnswer}
		</button>
		{#if useNumberSlider}
			<div class="stack-md">
				<div class="flex items-center justify-between gap-4">
					<span class="theme-text-muted text-sm font-bold">{activeStep?.slider_min}</span>
					<output
						class="theme-surface rounded-2xl border px-5 py-2 text-center text-3xl font-extrabold"
					>
						{answerValue}
					</output>
					<span class="theme-text-muted text-sm font-bold">{activeStep?.slider_max}</span>
				</div>
				<input
					class="number-slider"
					type="range"
					min={activeStep?.slider_min}
					max={activeStep?.slider_max}
					step={activeStep?.slider_step}
					bind:value={answerValue}
					disabled={inputDisabled}
				/>
			</div>
		{:else}
			<input
				class="input"
				type="number"
				min={activeStep?.slider_min}
				max={activeStep?.slider_max}
				step={activeStep?.slider_step ?? 1}
				bind:value={answerValue}
				disabled={inputDisabled}
				placeholder={activeStep?.input_placeholder ?? $messages.gameplay.enterNumber}
			/>
		{/if}
	</section>
{:else if activeStep?.input_kind === 'ordering'}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.orderingAnswer}</h2>
		<p class="theme-text-muted text-sm">
			{inputDisabled
				? hasSubmitted
					? $messages.gameplay.orderSubmitted
					: $messages.gameplay.reorderingDisabled
				: $messages.gameplay.dragOrTapItemsToOrder}
		</p>
		<button
			type="button"
			class="btn btn-primary"
			onclick={submitAnswer}
			disabled={inputDisabled || previewMode}
		>
			{$messages.gameplay.submitOrder}
		</button>
		<OrderingList
			items={orderingItems}
			disabled={inputDisabled}
			dragLabel={$messages.gameplay.dragOrderItem}
			moveUpLabel={$messages.gameplay.moveOrderItemUp}
			moveDownLabel={$messages.gameplay.moveOrderItemDown}
			onReorder={(items) => (orderingItems = items)}
		/>
	</section>
{:else if activeStep?.input_kind === 'radio'}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.chooseOne}</h2>
		<p class="theme-text-muted text-sm">
			{inputDisabled
				? hasSubmitted
					? $messages.gameplay.choiceLocked
					: $messages.gameplay.newSelectionsDisabled
				: $messages.gameplay.tapOneOption}
		</p>
		<div class="grid gap-3">
			{#each activeStep.input_options as option}
				<button
					type="button"
					class={`btn justify-start text-left text-xl ${
						selectedRadioOption === option ? 'btn-primary text-white' : 'btn-ghost'
					}`}
					disabled={inputDisabled}
					onclick={() => submitRadioOption(option)}
				>
					{option}
				</button>
			{/each}
		</div>
	</section>
{:else if activeStep?.input_kind === 'checkbox'}
	<section class="card controller-compact-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.chooseOneOrMore}</h2>
		<p class="theme-text-muted text-sm">
			{inputDisabled
				? hasSubmitted
					? $messages.gameplay.selectionSubmitted
					: $messages.gameplay.newSelectionsDisabled
				: $messages.gameplay.tapOptionsThenSubmit}
		</p>
		<button
			type="button"
			class="btn btn-primary"
			onclick={submitAnswer}
			disabled={inputDisabled || previewMode || selectedCheckboxOptions.length === 0}
		>
			{$messages.gameplay.submitSelection}
		</button>
		<div class="grid gap-3">
			{#each activeStep.input_options as option}
				<button
					type="button"
					class={`btn justify-start text-left text-xl ${
						selectedCheckboxOptions.includes(option) ? 'btn-primary text-white' : 'btn-ghost'
					}`}
					disabled={inputDisabled}
					onclick={() => toggleCheckboxOption(option)}
				>
					{option}
				</button>
			{/each}
		</div>
	</section>
{:else if activeStep?.input_kind === 'map'}
	<section class="card controller-compact-card map-answer-card">
		<div class="controller-action-row">
			<div class="min-w-0">
				<h2 class="label-title text-2xl">{$messages.gameplay.mapAnswer}</h2>
				<p class="controller-input-help theme-text-muted text-sm">
					{inputDisabled
						? hasSubmitted
							? $messages.gameplay.mapGuessSubmitted
							: $messages.gameplay.stepClosedAnswersDisabled
						: $messages.gameplay.tapMapToGuess}
				</p>
			</div>
			<button
				type="button"
				class="btn btn-primary controller-primary-action"
				onclick={submitAnswer}
				disabled={inputDisabled || previewMode || !selectedMapPoint}
			>
				{$messages.gameplay.submitMapGuess}
			</button>
		</div>
		{#if activeStep.map}
			<MapPointEditor
				mode="player"
				mapConfig={activeStep.map}
				selectedPoint={selectedMapPoint}
				editablePoint={!inputDisabled}
				heightClass="controller-map-height"
				resetViewKey={activeStep.id}
				onPointChange={(point) => (selectedMapPoint = point)}
			/>
		{/if}
	</section>
{:else if activeStep?.input_kind === 'drawing'}
	<section class="card controller-compact-card drawing-answer-card stack-md">
		<h2 class="label-title text-2xl">{$messages.gameplay.drawingAnswer}</h2>
		<p class="theme-text-muted text-sm">
			{inputDisabled
				? hasSubmitted
					? $messages.gameplay.drawingSubmitted
					: $messages.gameplay.stepClosedAnswersDisabled
				: $messages.gameplay.drawYourAnswer}
		</p>
		<div class="drawing-input-fill">
			<DrawingInput
				bind:this={drawingInput}
				disabled={inputDisabled}
				{mode}
				resetKey={drawingResetKey}
				submitPosition="top"
				onSubmit={submitDrawing}
			/>
		</div>
	</section>
{:else}
	<section class="card controller-compact-card text-center">
		<p class="text-lg">{$messages.gameplay.noPhoneInput}</p>
		{#if canContinueHostlessInfoSlide}
			<p class="theme-text-muted mt-2">{$messages.gameplay.youCanContinueInfoSlide}</p>
			<button
				type="button"
				class="btn btn-primary mt-4"
				onclick={onContinueInfoSlide}
				disabled={previewMode}
			>
				{$messages.gameplay.advanceStep}
			</button>
		{/if}
	</section>
{/if}

<style>
	.map-answer-card {
		flex: 1;
		display: flex;
		min-height: 0;
		flex-direction: column;
		gap: 0.65rem;
		padding: 0.6rem;
	}

	.drawing-answer-card {
		min-height: 0;
		gap: 0.55rem;
	}

	.drawing-input-fill {
		min-height: 0;
	}

	.drawing-vote-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
	}

	.drawing-vote-card {
		min-width: 0;
		touch-action: pan-y pinch-zoom;
		display: grid;
		gap: 0.65rem;
		border-radius: 1rem;
		border: 2px solid var(--party-border);
		background: var(--party-soft-surface);
		padding: 0.7rem;
		text-align: left;
		font-weight: 900;
		color: var(--party-ink);
		transition:
			border-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.drawing-vote-card:not(:disabled):hover {
		transform: translateY(-1px);
		border-color: var(--party-primary);
		box-shadow: 0 12px 24px rgb(15 23 42 / 0.12);
	}

	.drawing-vote-card-selected {
		border-color: var(--party-soft-primary-border);
		background: var(--party-soft-primary-bg);
	}

	.number-slider {
		appearance: none;
		width: 100%;
		min-height: 3.5rem;
		background: transparent;
	}

	.number-slider::-webkit-slider-runnable-track {
		height: 0.85rem;
		border-radius: 999px;
		background: linear-gradient(140deg, var(--party-primary), var(--party-primary-strong));
	}

	.number-slider::-moz-range-track {
		height: 0.85rem;
		border-radius: 999px;
		background: linear-gradient(140deg, var(--party-primary), var(--party-primary-strong));
	}

	.number-slider::-webkit-slider-thumb {
		appearance: none;
		width: 2.75rem;
		height: 2.75rem;
		margin-top: -0.95rem;
		border: 4px solid var(--party-surface-strong);
		border-radius: 999px;
		background: var(--party-accent);
		box-shadow: 0 8px 18px rgba(15, 23, 42, 0.18);
	}

	.number-slider::-moz-range-thumb {
		width: 2.35rem;
		height: 2.35rem;
		border: 4px solid var(--party-surface-strong);
		border-radius: 999px;
		background: var(--party-accent);
		box-shadow: 0 8px 18px rgba(15, 23, 42, 0.18);
	}

	.number-slider:focus-visible {
		outline: 4px solid rgba(14, 165, 233, 0.24);
		outline-offset: 0.25rem;
		border-radius: 999px;
	}

	.number-slider:disabled {
		opacity: 0.5;
	}

	:global(.controller-map-height) {
		height: clamp(18rem, calc(100dvh - 15rem), 44rem);
		min-height: 18rem;
	}

	@media (max-width: 640px) {
		.controller-input-help {
			margin-top: 0.1rem;
			font-size: 0.82rem;
			line-height: 1.2;
		}

		.map-answer-card :global(.map-shell) {
			flex: 1;
			height: auto;
			min-height: 18rem;
			border-radius: 0.75rem;
		}

		.drawing-answer-card {
			gap: 0.45rem;
		}

		.drawing-answer-card > p {
			font-size: 0.85rem;
			line-height: 1.2;
		}

		.drawing-input-fill {
			min-height: 0;
		}
	}
</style>
