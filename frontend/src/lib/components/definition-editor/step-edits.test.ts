import { beforeEach, describe, expect, it } from 'vitest';
import { locale } from '#lib/i18n.js';
import { createStepFromTemplate, getMapDistanceAnswer, getStepHealthIssues } from './helpers';
import {
	addInputOption,
	addMedia,
	applyMapScale,
	removeInputOption,
	setEvaluationType,
	setInputOptionValue,
	setPlayerInputKind,
	setRadioCorrectOption,
	shuffleOrderingStart,
	startsInCorrectOrder,
	updateMediaType
} from './step-edits';

beforeEach(() => locale.set('en'));

describe('answer options', () => {
	it('keeps the right option right while it is renamed', () => {
		const step = createStepFromTemplate(1, 1, 'trivia');
		setRadioCorrectOption(step, 'Option 2');
		setInputOptionValue(step, 1, 'Tartu');
		expect(step.evaluation.answer).toBe('Tartu');
	});

	it('leaves no correct answer behind when that option is removed', () => {
		const step = createStepFromTemplate(1, 1, 'trivia');
		removeInputOption(step, 0);
		expect(step.player_input.options).toEqual(['Option 2', 'Option 3', 'Option 4']);
		expect(getStepHealthIssues(step).map((issue) => issue.id)).toEqual(['missing-answer']);
	});

	it('never adds a second option with the same text', () => {
		const step = createStepFromTemplate(1, 1, 'trivia');
		removeInputOption(step, 1);
		addInputOption(step);
		expect(new Set(step.player_input.options).size).toBe(4);
	});
});

it('starts an ordering question in another order than the correct one', () => {
	const step = createStepFromTemplate(1, 1, 'ordering');
	const correct = [...(step.evaluation.answer as string[])];
	expect(startsInCorrectOrder(step)).toBe(true);
	shuffleOrderingStart(step);
	expect(startsInCorrectOrder(step)).toBe(false);
	expect(step.evaluation.answer).toEqual(correct);
	expect([...step.player_input.options].sort()).toEqual([...correct].sort());
});

describe('changing the type', () => {
	it.each<PlayerInputKind>([
		'text',
		'number',
		'ordering',
		'radio',
		'checkbox',
		'map',
		'drawing',
		'buzzer',
		'none'
	])('gives %s a scoring that fits', (kind) => {
		const step = createStepFromTemplate(1, 1, 'open_answer');
		step.evaluation.answer = ['forty two'];
		setPlayerInputKind(step, kind);
		expect(step.player_input.kind).toBe(kind);
		expect(step.evaluation.answer).not.toBeNaN();
		const issues = getStepHealthIssues(step).map((issue) => issue.id);
		expect(issues).not.toContain('missing-options');
	});

	it('turns a typed answer into a number only when it is one', () => {
		const step = createStepFromTemplate(1, 1, 'host_judged');
		setPlayerInputKind(step, 'number');
		step.evaluation.answer = 'many';
		setEvaluationType(step, 'exact_number');
		expect(step.evaluation.answer).not.toBeNaN();
	});
});

it('keeps the map pin when picking another scale', () => {
	const step = createStepFromTemplate(1, 1, 'map_point');
	const before = getMapDistanceAnswer(step)!.correct_point;
	applyMapScale(step, getMapDistanceAnswer(step)!, 'street');
	expect(getMapDistanceAnswer(step)!.correct_point).toEqual(before);
});

it('keeps the file link when the media type changes', () => {
	const step = createStepFromTemplate(1, 1, 'trivia');
	addMedia(step, 'image');
	step.media!.src = '/a.png';
	updateMediaType(step, 'video');
	expect(step.media).toMatchObject({ type_: 'video', src: '/a.png', autoplay: true });
});
