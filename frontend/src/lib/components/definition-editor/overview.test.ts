import { beforeEach, describe, expect, it } from 'vitest';
import { locale } from '#lib/i18n.js';
import { createStepFromTemplate, type StepTemplateId } from './helpers';
import { estimateMinutes, summarizeStep, totalPoints } from './overview';

function step(template: StepTemplateId, change: (step: StepDefinition) => void = () => {}) {
	const created = createStepFromTemplate(1, 1, template);
	change(created);
	return created;
}

beforeEach(() => locale.set('en'));

describe('one question in the overview', () => {
	it('shows the correct answer and what else is accepted', () => {
		expect(summarizeStep(step('trivia')).answer).toBe('Option 1');
		const typed = step('open_answer', (s) => (s.evaluation.answer = ['Paris', 'Paname', '']));
		expect(summarizeStep(typed)).toMatchObject({ answer: 'Paris', extra: '+1', problems: [] });
		const guess = step('closest_guess', (s) => {
			s.evaluation.answer = 42;
			s.evaluation.number_bands = [
				{ distance: 5, points: 1 },
				{ distance: 10, points: 1 }
			];
		});
		expect(summarizeStep(guess)).toMatchObject({ answer: '42', extra: '± 10' });
	});

	it('says what to fix', () => {
		const typed = step('open_answer', (s) => (s.title = ' '));
		expect(summarizeStep(typed).problems).toEqual(['No title', 'No correct answer']);
		const pin = step('map_point', (s) => {
			(s.evaluation.answer as { correct_point: MapPoint }).correct_point = { lat: 89, lng: 179 };
			s.player_input.map!.bounds = { south: 10, west: 10, north: 20, east: 20 };
		});
		expect(summarizeStep(pin).problems).toEqual(['Pin outside the map area']);
	});

	it('marks questions only a host can judge, once', () => {
		expect(summarizeStep(step('buzzer'))).toMatchObject({ needsHost: 'Needs a host' });
		expect(summarizeStep(step('host_judged')).needsHost).toBe('Needs a host or a correct answer');
		expect(summarizeStep(step('trivia')).needsHost).toBeNull();
		expect(summarizeStep(step('open_answer')).needsHost).toBeNull();
	});
});

it('adds up points and time', () => {
	const steps = [
		step('trivia', (s) => ((s.evaluation.points = 100), (s.timer.seconds = 35))),
		step('blank', (s) => ((s.evaluation.points = 0), (s.timer.seconds = 35)))
	];
	expect(totalPoints(steps)).toBe(100);
	expect(estimateMinutes(steps)).toBe(2);
});
