import { getMessages } from '#lib/i18n.js';
import { DEFAULT_COVER_COLOR } from '#lib/theme.js';
import {
	DEFAULT_EVALUATION_BY_INPUT_KIND,
	DEFAULT_MAP_CONFIG,
	INPUT_KIND_EVALUATIONS,
	MEDIA_TYPES,
	buildCheckboxWeightedAnswer,
	buildDefaultMapDistanceAnswer,
	clampMapPointToBounds,
	getCheckboxOptionScores,
	getMapDistanceAnswer,
	getNumberAnswer,
	getOrderingAnswer,
	getRadioCorrectOption,
	isCheckboxWeightedAnswer,
	isMapDistanceAnswer,
	normalizeMapDistanceAnswerForMode
} from './helpers';

/** Changes to one question that touch more than one of its fields. They change `step` in place. */

export type MediaType = (typeof MEDIA_TYPES)[number];

function syncCheckboxWeightedAnswer(step: StepDefinition) {
	const fallbackAnswer = buildCheckboxWeightedAnswer(step.player_input.options);
	const currentEntries = isCheckboxWeightedAnswer(step.evaluation.answer)
		? step.evaluation.answer.option_scores
		: fallbackAnswer.option_scores;
	const pointsByOption = new Map(currentEntries.map((entry) => [entry.option, entry.points]));
	step.evaluation.answer = {
		option_scores: step.player_input.options.map((option) => ({
			option,
			points: pointsByOption.get(option) ?? 0
		}))
	};
}

function syncOrderingAnswer(step: StepDefinition) {
	const availableOptions = [...step.player_input.options];
	const unusedOptions = [...availableOptions];
	const orderedValues = getOrderingAnswer(step);
	const nextOrder: string[] = [];
	for (const value of orderedValues) {
		const optionIndex = unusedOptions.indexOf(value);
		if (optionIndex === -1) {
			continue;
		}
		nextOrder.push(unusedOptions.splice(optionIndex, 1)[0]);
	}
	step.evaluation.answer = [...nextOrder, ...unusedOptions];
}

function applyEvaluationDefaults(step: StepDefinition) {
	const allowedEvaluations = INPUT_KIND_EVALUATIONS[step.player_input.kind];
	if (!allowedEvaluations.includes(step.evaluation.type_)) {
		setEvaluationType(step, DEFAULT_EVALUATION_BY_INPUT_KIND[step.player_input.kind]);
		return;
	}

	if (step.evaluation.type_ === 'ordering_match') {
		step.evaluation.answer = [...step.player_input.options];
		return;
	}
	if (step.evaluation.type_ === 'multi_select_weighted') {
		syncCheckboxWeightedAnswer(step);
		return;
	}
	if (step.evaluation.type_ === 'map_distance') {
		step.player_input.map = step.player_input.map ?? structuredClone(DEFAULT_MAP_CONFIG);
		const answer =
			getMapDistanceAnswer(step) ?? buildDefaultMapDistanceAnswer(step.player_input.map);
		step.evaluation.answer = {
			...answer,
			correct_point: clampMapPointToBounds(answer.correct_point, step.player_input.map.bounds)
		};
		step.evaluation.points = answer.max_points;
		return;
	}
	if (step.evaluation.type_ === 'exact_text' && step.player_input.kind === 'radio') {
		step.evaluation.answer = getRadioCorrectOption(step) || step.player_input.options[0] || '';
		step.evaluation.max_distance = step.evaluation.max_distance ?? 2;
		return;
	}
	if (step.evaluation.type_ === 'exact_text' && step.player_input.kind === 'text') {
		step.evaluation.max_distance = step.evaluation.max_distance ?? 2;
		if (
			isCheckboxWeightedAnswer(step.evaluation.answer) ||
			isMapDistanceAnswer(step.evaluation.answer)
		) {
			step.evaluation.answer = [''];
		}
		return;
	}
	if (step.evaluation.type_ === 'exact_number' || step.evaluation.type_ === 'closest_number') {
		step.evaluation.answer = getNumberAnswer(step) ?? 0;
		step.evaluation.number_bands =
			step.evaluation.type_ === 'closest_number' ? (step.evaluation.number_bands ?? []) : undefined;
		return;
	}
	if (
		Array.isArray(step.evaluation.answer) ||
		isCheckboxWeightedAnswer(step.evaluation.answer) ||
		isMapDistanceAnswer(step.evaluation.answer)
	) {
		step.evaluation.answer = '';
	}
}

export function setPlayerInputKind(step: StepDefinition, kind: PlayerInputKind) {
	step.player_input.kind = kind;
	if (kind === 'ordering' || kind === 'radio' || kind === 'checkbox') {
		if (step.player_input.options.length < 2) {
			step.player_input.options = [
				getMessages().editor.optionName(1),
				getMessages().editor.optionName(2)
			];
		}
	} else {
		step.player_input.options = [];
	}
	if (kind === 'map') {
		step.player_input.map = step.player_input.map ?? structuredClone(DEFAULT_MAP_CONFIG);
	} else {
		step.player_input.map = undefined;
	}
	if (kind !== 'number') {
		step.player_input.min_value = undefined;
		step.player_input.max_value = undefined;
		step.player_input.step = undefined;
	}
	applyEvaluationDefaults(step);
}

export function setEvaluationType(step: StepDefinition, evaluationType: EvaluationType) {
	step.evaluation.type_ = evaluationType;
	if (evaluationType === 'ordering_match') {
		step.evaluation.answer = [...step.player_input.options];
		return;
	}
	if (evaluationType === 'exact_number' || evaluationType === 'closest_number') {
		step.evaluation.answer = getNumberAnswer(step) ?? 0;
		step.evaluation.number_bands =
			evaluationType === 'closest_number' ? (step.evaluation.number_bands ?? []) : undefined;
		return;
	}
	if (evaluationType === 'multi_select_weighted') {
		syncCheckboxWeightedAnswer(step);
		return;
	}
	if (evaluationType === 'map_distance') {
		step.player_input.map = step.player_input.map ?? structuredClone(DEFAULT_MAP_CONFIG);
		step.evaluation.answer = buildDefaultMapDistanceAnswer(step.player_input.map);
		step.evaluation.points = getMapDistanceAnswer(step)?.max_points ?? step.evaluation.points;
		return;
	}
	if (evaluationType === 'favorite_vote') {
		step.evaluation.answer = null;
		step.evaluation.points = step.evaluation.points || 1;
		return;
	}
	if (evaluationType === 'exact_text' && step.player_input.kind === 'radio') {
		step.evaluation.answer = getRadioCorrectOption(step) || step.player_input.options[0] || '';
		step.evaluation.max_distance = step.evaluation.max_distance ?? 2;
		return;
	}
	if (evaluationType === 'exact_text' && step.player_input.kind === 'text') {
		step.evaluation.max_distance = step.evaluation.max_distance ?? 2;
		if (
			step.evaluation.answer === null ||
			step.evaluation.answer === undefined ||
			isCheckboxWeightedAnswer(step.evaluation.answer) ||
			isMapDistanceAnswer(step.evaluation.answer)
		) {
			step.evaluation.answer = [''];
		}
		return;
	}
	if (evaluationType === 'none') {
		step.evaluation.answer = null;
		return;
	}
	if (
		Array.isArray(step.evaluation.answer) ||
		isCheckboxWeightedAnswer(step.evaluation.answer) ||
		isMapDistanceAnswer(step.evaluation.answer)
	) {
		step.evaluation.answer = '';
	}
}

export function addInputOption(step: StepDefinition) {
	// Two options with the same text could not be told apart.
	const { options } = step.player_input;
	const taken = new Set(options);
	let number = options.length + 1;
	while (taken.has(getMessages().editor.optionName(number))) number += 1;
	options.push(getMessages().editor.optionName(number));
	if (step.evaluation.type_ === 'ordering_match') {
		syncOrderingAnswer(step);
		return;
	}
	if (step.evaluation.type_ === 'multi_select_weighted') {
		syncCheckboxWeightedAnswer(step);
		return;
	}
	if (step.evaluation.type_ === 'exact_text' && step.player_input.kind === 'radio') {
		step.evaluation.answer = getRadioCorrectOption(step) || step.player_input.options[0] || '';
	}
}

export function removeInputOption(step: StepDefinition, optionIndex: number) {
	const wasCorrect = step.player_input.options.indexOf(getRadioCorrectOption(step)) === optionIndex;
	step.player_input.options.splice(optionIndex, 1);
	if (step.evaluation.type_ === 'ordering_match') {
		syncOrderingAnswer(step);
		return;
	}
	if (step.evaluation.type_ === 'multi_select_weighted') {
		syncCheckboxWeightedAnswer(step);
		return;
	}
	if (step.evaluation.type_ === 'exact_text' && step.player_input.kind === 'radio') {
		// Left empty so the editor asks for a new one instead of picking it quietly.
		if (wasCorrect) {
			step.evaluation.answer = '';
		}
	}
}

export function setOrderingAnswerOrder(step: StepDefinition, values: string[]) {
	step.evaluation.answer = [...values];
	syncOrderingAnswer(step);
}

/** The option at `optionIndex` stands at `place` in the correct order. */
export function renameOrderingItem(
	step: StepDefinition,
	place: number,
	optionIndex: number,
	value: string
) {
	const order = getOrderingAnswer(step);
	order[place] = value;
	step.player_input.options[optionIndex] = value;
	if (step.evaluation.type_ === 'ordering_match') {
		step.evaluation.answer = order;
	}
}

/** Players get the items in the saved order, so it must not be the correct one already. */
export function startsInCorrectOrder(step: StepDefinition): boolean {
	const order = getOrderingAnswer(step);
	return step.player_input.options.every((option, index) => option === order[index]);
}

export function shuffleOrderingStart(step: StepDefinition, random = Math.random) {
	const order = getOrderingAnswer(step);
	const next = [...step.player_input.options];
	for (let index = next.length - 1; index > 0; index -= 1) {
		const other = Math.floor(random() * (index + 1));
		[next[index], next[other]] = [next[other], next[index]];
	}
	if (next.every((option, index) => option === order[index])) {
		next.push(next.shift()!);
	}
	step.player_input.options = next;
}

export function setInputOptionValue(step: StepDefinition, optionIndex: number, value: string) {
	const previousCheckboxScores = getCheckboxOptionScores(step);
	const wasCorrect = step.player_input.options.indexOf(getRadioCorrectOption(step)) === optionIndex;
	step.player_input.options[optionIndex] = value;
	if (step.evaluation.type_ === 'multi_select_weighted') {
		const currentScores = step.player_input.options.map((option, index) =>
			index === optionIndex
				? { option: value, points: previousCheckboxScores[index]?.points ?? 0 }
				: { option, points: previousCheckboxScores[index]?.points ?? 0 }
		);
		step.evaluation.answer = { option_scores: currentScores };
		return;
	}
	if (step.evaluation.type_ === 'exact_text' && step.player_input.kind === 'radio') {
		if (wasCorrect) {
			step.evaluation.answer = value;
		}
	}
}

export function setRadioCorrectOption(step: StepDefinition, option: string) {
	step.evaluation.answer = option;
}

export function setCheckboxOptionPoints(step: StepDefinition, optionIndex: number, points: number) {
	const nextScores = getCheckboxOptionScores(step).map((entry, index) =>
		index === optionIndex ? { ...entry, points } : entry
	);
	step.evaluation.answer = { option_scores: nextScores };
}

export function addMedia(step: StepDefinition, mediaType: MediaType = 'image') {
	step.media = {
		type_: 'image',
		src: '',
		reveal: 'none',
		loop: false,
		blur_amount: undefined,
		blur_circle_start_size: undefined,
		blur_circle_background: 'blur',
		blur_circle_background_color: DEFAULT_COVER_COLOR,
		blur_reveal_curve: undefined,
		blur_circle_reveal_curve: undefined,
		zoom_reveal_curve: undefined,
		zoom_start: undefined,
		zoom_origin_x: undefined,
		zoom_origin_y: undefined
	};
	if (mediaType !== 'image') updateMediaType(step, mediaType);
}

export function removeMedia(step: StepDefinition) {
	step.media = undefined;
}

export function updateMediaType(step: StepDefinition, mediaType: MediaType) {
	if (!step.media) {
		addMedia(step);
	}
	if (!step.media) {
		return;
	}
	const previousMedia = step.media;
	if (mediaType === 'image') {
		step.media = {
			type_: 'image',
			src: previousMedia.src,
			reveal: previousMedia.type_ === 'image' ? previousMedia.reveal : 'none',
			loop: previousMedia.loop,
			blur_amount: previousMedia.type_ === 'image' ? previousMedia.blur_amount : undefined,
			blur_circle_start_size:
				previousMedia.type_ === 'image' ? previousMedia.blur_circle_start_size : undefined,
			blur_circle_background:
				previousMedia.type_ === 'image' ? (previousMedia.blur_circle_background ?? 'blur') : 'blur',
			blur_circle_background_color:
				previousMedia.type_ === 'image'
					? (previousMedia.blur_circle_background_color ?? DEFAULT_COVER_COLOR)
					: DEFAULT_COVER_COLOR,
			blur_reveal_curve:
				previousMedia.type_ === 'image' ? previousMedia.blur_reveal_curve : undefined,
			blur_circle_reveal_curve:
				previousMedia.type_ === 'image' ? previousMedia.blur_circle_reveal_curve : undefined,
			zoom_reveal_curve:
				previousMedia.type_ === 'image' ? previousMedia.zoom_reveal_curve : undefined,
			zoom_start: previousMedia.type_ === 'image' ? previousMedia.zoom_start : undefined,
			zoom_origin_x: previousMedia.type_ === 'image' ? previousMedia.zoom_origin_x : undefined,
			zoom_origin_y: previousMedia.type_ === 'image' ? previousMedia.zoom_origin_y : undefined
		};
		return;
	}
	if (mediaType === 'video') {
		step.media = {
			type_: 'video',
			src: previousMedia.src,
			reveal: 'none',
			loop: previousMedia.loop,
			autoplay: previousMedia.type_ === 'video' ? (previousMedia.autoplay ?? true) : true,
			hide_youtube_title:
				previousMedia.type_ === 'video' ? (previousMedia.hide_youtube_title ?? false) : false
		};
		return;
	}
	step.media = {
		type_: 'audio',
		src: previousMedia.src,
		reveal: 'none',
		loop: previousMedia.loop
	};
}

export function setMapAnswer(step: StepDefinition, answer: MapDistanceAnswer) {
	const normalized = normalizeMapDistanceAnswerForMode(
		answer,
		step.player_input.map ?? DEFAULT_MAP_CONFIG
	);
	step.evaluation.answer = normalized;
	step.evaluation.points = normalized.max_points;
}

export type MapScale = 'street' | 'city' | 'country';

/** Ready-made scoring for how closely players can be expected to know the place. */
export function applyMapScale(step: StepDefinition, answer: MapDistanceAnswer, scale: MapScale) {
	const labels = getMessages().editor.mapBandLabels;
	if (scale === 'country') {
		setMapAnswer(step, {
			...answer,
			scoring_mode: 'linear',
			max_points: 5,
			zero_distance_m: 1_000_000,
			full_credit_distance_m: 25_000,
			bands: answer.bands ?? []
		});
		return;
	}
	const distances = scale === 'street' ? [100, 500, 1500] : [1000, 5000, 20_000];
	setMapAnswer(step, {
		...answer,
		scoring_mode: 'bands',
		max_points: 5,
		zero_distance_m: null,
		full_credit_distance_m: null,
		bands: distances.map((distance_m, index) => ({
			distance_m,
			points: [5, 3, 1][index],
			label: labels[scale][index]
		}))
	});
}

export function setMapScoringMode(
	step: StepDefinition,
	answer: MapDistanceAnswer,
	mode: MapDistanceAnswer['scoring_mode']
) {
	if (mode === 'bands') {
		setMapAnswer(step, {
			...answer,
			scoring_mode: 'bands',
			zero_distance_m: null,
			full_credit_distance_m: null,
			bands: answer.bands?.length
				? answer.bands
				: [{ distance_m: 1000, points: answer.max_points, label: '' }]
		});
		return;
	}
	setMapAnswer(step, {
		...answer,
		scoring_mode: 'linear',
		zero_distance_m: answer.zero_distance_m ?? 50_000,
		full_credit_distance_m: answer.full_credit_distance_m ?? 500
	});
}
