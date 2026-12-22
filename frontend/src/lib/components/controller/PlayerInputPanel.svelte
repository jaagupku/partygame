<script lang="ts">
	import AnswerCard from '#lib/components/phone/AnswerCard.svelte';
	import BuzzerInput from '#lib/components/phone/BuzzerInput.svelte';
	import ChoiceInput from '#lib/components/phone/ChoiceInput.svelte';
	import DrawingVote from '#lib/components/phone/DrawingVote.svelte';
	import KeypadInput from '#lib/components/phone/KeypadInput.svelte';
	import MultiInput from '#lib/components/phone/MultiInput.svelte';
	import OrderInput from '#lib/components/phone/OrderInput.svelte';
	import PhoneMessage from '#lib/components/phone/PhoneMessage.svelte';
	import ProductChoice from '#lib/components/phone/ProductChoice.svelte';
	import ResultScreen from '#lib/components/phone/ResultScreen.svelte';
	import SliderInput from '#lib/components/phone/SliderInput.svelte';
	import { getDrawingVoteRubric } from '#lib/drawing-vote.js';
	import { locale, messages } from '#lib/i18n.js';
	import DrawingInput from '#lib/components/DrawingInput.svelte';
	import { triggerBuzzerHapticPulse } from '#lib/haptics.js';
	import MapPointEditor from '#lib/components/MapPointEditor.svelte';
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
		hasSubmitted: boolean;
		playerId: string;
		showPriceReady?: boolean;
		priceReady?: boolean;
		onTogglePriceReady?: () => void;
		submissionError?: SubmissionRejectedReason;
		players?: Map<string, Player>;
		buzzedPlayerId?: string;
		/** What this answer earned, once the answer is on the TV. */
		result?: StepResult;
		revealedAnswer?: RevealedAnswer;
		answerResult?: 'none' | 'correct' | 'wrong';
		place?: number;
		placeBefore?: number;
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
		hasSubmitted,
		playerId,
		showPriceReady = false,
		priceReady = false,
		onTogglePriceReady,
		submissionError,
		players = new Map(),
		buzzedPlayerId,
		result,
		revealedAnswer,
		answerResult = 'none',
		place,
		placeBefore,
		mode = 'live',
		onContinueInfoSlide,
		onSubmitAnswer,
		onSubmitDrawingVote
	}: PlayerInputPanelProps = $props();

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
	let editing = $state(false);

	const productMode = $derived(activeStep?.calorie_mode ?? activeStep?.price_mode);
	const products = $derived(
		activeStep?.calorie_products?.length
			? activeStep.calorie_products
			: (activeStep?.price_products ?? [])
	);
	const validPrice = $derived(
		activeStep?.calorie_mode
			? /^\d+$/.test(String(answerValue)) && Number(answerValue) <= 1000000
			: /^\d+(?:[.,]\d{1,2})?$/.test(String(answerValue))
	);
	// Only a reveal that follows the question counts up on the TV, never a reload.
	let askedId = $state<string>();
	$effect(() => {
		if (displayPhase !== 'answer_reveal') askedId = activeStep?.id;
	});
	const canReviseAnswer = $derived(Boolean(productMode) || activeStep?.input_kind === 'radio');
	const inputDisabled = $derived(
		baseInputDisabled ||
			Boolean(activeStep?.price_transition) ||
			(!canReviseAnswer && pendingSubmissionStepId === activeStep?.id)
	);
	const buzzerLockedOut = $derived(disabledBuzzerPlayerIds.includes(playerId));
	const useNumberSlider = $derived(hasConfiguredNumberSlider(activeStep));
	const visibleDrawingItems = $derived(drawingItems.filter((item) => item.id !== ownDrawingId));
	/** Votes earn points too; no votes is not worth a mention. */
	const earned = $derived.by<StepResult | undefined>(() => {
		const own = drawingItems.find((item) => item.id === ownDrawingId);
		return own?.points_awarded
			? { player_id: playerId, value: null, points: own.points_awarded }
			: result;
	});
	const drawingVoteRubric = $derived(getDrawingVoteRubric(activeStep));
	const drawingResetKey = $derived(
		activeStep ? `${activeStep.id}:${activeStep.timer.started_at ?? 'not-started'}` : ''
	);
	const previewMode = $derived(mode === 'preview');
	const drawingVoteDisabled = $derived(baseInputDisabled || previewMode);
	const number = $derived(productMode === 'guess' || activeStep?.input_kind === 'number');
	const answerReady = $derived(
		productMode === 'guess'
			? validPrice
			: number
				? String(answerValue).trim() !== '' &&
					Number.isFinite(Number(String(answerValue).replace(',', '.')))
				: activeStep?.input_kind === 'checkbox'
					? selectedCheckboxOptions.length > 0
					: activeStep?.input_kind === 'map'
						? Boolean(selectedMapPoint)
						: true
	);
	/** A rejected drawing has to stay on the canvas until the server has it. */
	const sent = $derived(
		hasSubmitted ||
			(activeStep?.input_kind !== 'drawing' && pendingSubmissionStepId === activeStep?.id)
	);
	const screen = $derived.by(() => {
		const step = activeStep;
		if (!step) return 'tv';
		if (previewMode && displayPhase !== 'drawing_vote') return 'input';
		if (step.price_transition) return 'soon';
		if (displayPhase === 'answer_reveal') return 'result';
		if (step.input_kind === 'none') return 'tv';
		if (step.input_kind === 'drawing' && displayPhase === 'drawing_vote') return 'vote';
		if (answerResult === 'correct') return 'right';
		if (step.input_kind === 'buzzer') return 'input';
		if (answerResult === 'wrong') return 'wrong';
		if (sent && !(editing && !baseInputDisabled)) return 'locked';
		if (baseInputDisabled) return 'closed';
		return 'input';
	});
	const ownAnswer = $derived.by<{ text: string; index?: number } | null>(() => {
		const step = activeStep;
		if (!step) return null;
		if (productMode === 'compare') {
			const index = products.findIndex((product) => product.id === selectedRadioOption);
			return index < 0 ? null : { text: products[index].title, index };
		}
		if (step.input_kind === 'radio') {
			const index = step.input_options.indexOf(selectedRadioOption ?? '');
			return index < 0 ? null : { text: step.input_options[index], index };
		}
		if (step.input_kind === 'checkbox' && selectedCheckboxOptions.length)
			return { text: selectedCheckboxOptions.join(' · ') };
		if (number && answerReady)
			return {
				text: step.price_mode
					? Number(String(answerValue).replace(',', '.')).toLocaleString($locale, {
							style: 'currency',
							currency: 'EUR'
						})
					: `${answerValue}${step.calorie_mode ? ' kcal' : ''}`
			};
		if (step.input_kind === 'text' && String(answerValue).trim())
			return { text: String(answerValue) };
		return null;
	});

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
			editing = false;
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
		editing = false;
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
			return answerReady ? Number(String(answerValue).replace(',', '.')) : undefined;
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

{#snippet action(label: string, onclick: () => void, disabled: boolean)}
	<button type="button" class="phone-action" {disabled} {onclick}>{label}</button>
{/snippet}

<div class="panel" data-screen={screen}>
	{#if !activeStep || screen === 'tv'}
		<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
		{#if canContinueHostlessInfoSlide}
			<div class="phone-actions">
				{@render action($messages.phone.next, onContinueInfoSlide, previewMode)}
			</div>
		{/if}
	{:else if screen === 'soon'}
		<PhoneMessage mark="tv" title={$messages.phone.getReady} />
	{:else if screen === 'result'}
		<ResultScreen
			step={activeStep}
			{playerId}
			result={earned}
			{revealedAnswer}
			{place}
			{placeBefore}
			live={productMode === 'guess' && askedId === activeStep.id}
		/>
		{#if showPriceReady}
			<div class="phone-actions">
				<button
					type="button"
					class="phone-action"
					class:quiet={priceReady}
					aria-pressed={priceReady}
					disabled={previewMode || !onTogglePriceReady}
					onclick={() => onTogglePriceReady?.()}
				>
					{priceReady ? $messages.phone.notReady : $messages.phone.ready}
				</button>
			</div>
		{/if}
	{:else if screen === 'right'}
		<PhoneMessage mark="check" title={$messages.phone.right} />
	{:else if screen === 'wrong'}
		<PhoneMessage mark="cross" title={$messages.phone.notThisTime} />
	{:else if screen === 'closed'}
		<PhoneMessage mark="clock" title={$messages.phone.timeUp} />
	{:else if screen === 'locked'}
		<PhoneMessage mark="check" title={$messages.phone.lockedIn}>
			{#if ownAnswer}<AnswerCard {...ownAnswer} />{/if}
			{#if canReviseAnswer && !baseInputDisabled}
				<button type="button" class="change" onclick={() => (editing = true)}>
					{$messages.phone.changeAnswer}
				</button>
			{/if}
		</PhoneMessage>
	{:else if screen === 'vote'}
		{#if visibleDrawingItems.length > 0}
			<DrawingVote
				title={drawingVoteRubric || $messages.phone.vote}
				items={drawingItems}
				own={ownDrawingId}
				selected={selectedDrawingVoteId}
				disabled={drawingVoteDisabled}
				onpick={submitDrawingVote}
			/>
		{:else}
			<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
		{/if}
	{:else if productMode === 'compare'}
		<ProductChoice
			{products}
			selected={selectedRadioOption}
			disabled={inputDisabled}
			onpick={submitRadioOption}
		/>
	{:else if productMode === 'guess'}
		<p class="product">{products[0]?.title}</p>
		<KeypadInput
			bind:value={answerValue}
			disabled={inputDisabled}
			prefix={activeStep.price_mode ? '€' : ''}
			suffix={activeStep.calorie_mode ? 'kcal' : ''}
			decimals={Boolean(activeStep.price_mode)}
			onenter={submitAnswer}
		/>
		{@render action(
			$messages.phone.lockIn,
			submitAnswer,
			inputDisabled || previewMode || !answerReady
		)}
	{:else if activeStep.input_kind === 'buzzer'}
		<BuzzerInput
			open={buzzerActive}
			mine={buzzedPlayerId === playerId}
			other={buzzedPlayerId ? players.get(buzzedPlayerId) : undefined}
			lockedOut={buzzerLockedOut}
			disabled={inputDisabled || previewMode}
			onbuzz={buzz}
		/>
	{:else if activeStep.input_kind === 'text'}
		<form
			class="text"
			onsubmit={(event) => {
				event.preventDefault();
				submitAnswer();
			}}
		>
			<input
				type="text"
				autocomplete="off"
				enterkeyhint="send"
				bind:value={answerValue}
				disabled={inputDisabled}
				aria-label={$messages.phone.answer}
				placeholder={activeStep.input_placeholder || $messages.phone.answer}
			/>
			<button
				type="submit"
				class="phone-action"
				disabled={inputDisabled || previewMode || !String(answerValue).trim()}
			>
				{$messages.phone.send}
			</button>
		</form>
	{:else if activeStep.input_kind === 'number'}
		{#if hasConfiguredNumberSlider(activeStep)}
			<SliderInput
				bind:value={answerValue}
				min={activeStep.slider_min}
				max={activeStep.slider_max}
				step={activeStep.slider_step}
				disabled={inputDisabled}
			/>
		{:else}
			<KeypadInput
				bind:value={answerValue}
				disabled={inputDisabled}
				negative
				onenter={submitAnswer}
			/>
		{/if}
		{@render action(
			$messages.phone.lockIn,
			submitAnswer,
			inputDisabled || previewMode || !answerReady
		)}
	{:else if activeStep.input_kind === 'ordering'}
		<OrderInput
			items={orderingItems}
			options={activeStep.input_options}
			disabled={inputDisabled}
			onreorder={(items) => (orderingItems = items)}
		/>
		{@render action($messages.phone.lockIn, submitAnswer, inputDisabled || previewMode)}
	{:else if activeStep.input_kind === 'radio'}
		<ChoiceInput
			options={activeStep.input_options}
			selected={selectedRadioOption}
			disabled={inputDisabled}
			onpick={submitRadioOption}
		/>
	{:else if activeStep.input_kind === 'checkbox'}
		<MultiInput
			options={activeStep.input_options}
			selected={selectedCheckboxOptions}
			disabled={inputDisabled}
			ontoggle={toggleCheckboxOption}
		/>
		{@render action(
			$messages.phone.lockIn,
			submitAnswer,
			inputDisabled || previewMode || !answerReady
		)}
	{:else if activeStep.input_kind === 'map'}
		<div class="map">
			{#if activeStep.map}
				<MapPointEditor
					mode="player"
					mapConfig={activeStep.map}
					selectedPoint={selectedMapPoint}
					editablePoint={!inputDisabled}
					heightClass="phone-map"
					resetViewKey={activeStep.id}
					onPointChange={(point) => (selectedMapPoint = point)}
				/>
			{/if}
		</div>
		{@render action(
			$messages.phone.lockIn,
			submitAnswer,
			inputDisabled || previewMode || !answerReady
		)}
	{:else if activeStep.input_kind === 'drawing'}
		{#if activeStep.title}<h1>{activeStep.title}</h1>{/if}
		<DrawingInput
			bind:this={drawingInput}
			disabled={inputDisabled}
			{mode}
			resetKey={drawingResetKey}
			onSubmit={submitDrawing}
		/>
	{:else}
		<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
	{/if}
</div>

<style>
	.panel {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 14px;
	}
	h1 {
		flex-shrink: 0;
		font-size: 22px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.product {
		flex-shrink: 0;
		color: var(--party-subtle);
		font-size: 20px;
		font-weight: 600;
		line-height: 1.2;
		text-align: center;
	}
	.change {
		color: var(--party-subtle);
		font-family: var(--font-body);
		font-size: 17px;
		font-weight: 600;
		padding: 8px 16px;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.text {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding-top: 12px;
	}
	.text input {
		width: 100%;
		height: 72px;
		border: 2px solid var(--party-border);
		border-radius: 18px;
		background: var(--party-surface);
		font-size: 26px;
		font-weight: 700;
		outline: none;
		padding: 0 20px;
	}
	.text input:focus {
		border-color: var(--party-primary-ink);
	}
	.text input::placeholder {
		color: var(--party-subtle);
		font-weight: 600;
		opacity: 0.7;
	}
	.map {
		min-height: 240px;
		flex: 1;
	}
	.map :global(.phone-map) {
		height: 100%;
		min-height: 0;
		border: 0;
		border-radius: 22px;
	}
</style>
