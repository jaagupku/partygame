import { getMessages } from '#lib/i18n.js';
import {
	getCheckboxOptionScores,
	getMapDistanceAnswer,
	getMaximumStepPoints,
	getNumberToleranceBands,
	getOrderingAnswer,
	getRadioCorrectOption,
	getStepHealthIssues,
	getTextAnswer,
	getTextAnswers
} from './helpers';

/** What one question looks like in a single table row. */
export type StepSummary = {
	/** The correct answer, or what decides instead of one. */
	answer: string;
	/** Further accepted answers ("+2") or how far off still counts ("± 5"). */
	extra: string;
	points: number;
	/** Players can also get less than `points`. */
	partialPoints: boolean;
	seconds: number | null;
	/** Things to fix before playing. */
	problems: string[];
	needsHost: string | null;
};

/** Average time a question takes besides its timer: reading it out, the answer, the points. */
const SECONDS_AROUND_A_QUESTION = 25;
const SECONDS_WITHOUT_TIMER = 30;

function answerText(step: StepDefinition): { answer: string; extra?: string } {
	const { type_ } = step.evaluation;
	if (type_ === 'favorite_vote') return { answer: getMessages().editor.playersVote };
	if (type_ === 'none') return { answer: '' };
	if (type_ === 'ordering_match') return { answer: getOrderingAnswer(step).join(', ') };
	if (type_ === 'multi_select_weighted') {
		const right = getCheckboxOptionScores(step).filter((entry) => entry.points > 0);
		return { answer: right.map((entry) => entry.option).join(', ') };
	}
	if (type_ === 'map_distance') {
		const point = getMapDistanceAnswer(step)?.correct_point;
		return { answer: point ? `${point.lat.toFixed(2)}, ${point.lng.toFixed(2)}` : '' };
	}
	if (type_ === 'closest_number') {
		const widest = Math.max(0, ...getNumberToleranceBands(step).map((band) => band.distance));
		return { answer: String(step.evaluation.answer ?? ''), extra: widest ? `± ${widest}` : '' };
	}
	if (type_ === 'exact_number') return { answer: String(step.evaluation.answer ?? '') };
	if (step.player_input.kind === 'radio' && type_ === 'exact_text') {
		return { answer: getRadioCorrectOption(step) };
	}
	if (type_ === 'exact_text') {
		const [first = '', ...others] = getTextAnswers(step).filter((value) => value.trim());
		return { answer: first, extra: others.length ? `+${others.length}` : '' };
	}
	return { answer: getTextAnswer(step) };
}

export function summarizeStep(step: StepDefinition): StepSummary {
	const issues = getStepHealthIssues(step);
	const { answer, extra = '' } = answerText(step);
	const type = step.evaluation.type_;
	return {
		answer,
		extra,
		points: type === 'none' ? 0 : getMaximumStepPoints(step),
		partialPoints:
			type === 'multi_select_weighted' ||
			type === 'map_distance' ||
			(type === 'closest_number' && getNumberToleranceBands(step).length > 0),
		seconds: step.timer.seconds ?? null,
		problems: issues.filter((issue) => issue.id !== 'needs-host').map((issue) => issue.label),
		needsHost: issues.find((issue) => issue.id === 'needs-host')?.label ?? null
	};
}

export function totalPoints(steps: StepDefinition[]): number {
	return steps.reduce((total, step) => total + summarizeStep(step).points, 0);
}

export function estimateMinutes(steps: StepDefinition[]): number {
	const seconds = steps.reduce((total, step) => {
		const own =
			step.timer.seconds ?? (step.player_input.kind === 'none' ? 0 : SECONDS_WITHOUT_TIMER);
		return total + own + SECONDS_AROUND_A_QUESTION;
	}, 0);
	return Math.round(seconds / 60);
}
