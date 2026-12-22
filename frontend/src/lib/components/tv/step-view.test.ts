import { describe, expect, it } from 'vitest';
import {
	distanceMeters,
	formatMeters,
	pickedBy,
	playerAnswer,
	shownOrder,
	stepLayout,
	toList
} from './step-view';

const step = (over: Partial<RuntimeStepState>) =>
	({
		id: 's',
		title: 'Q',
		evaluation_type: 'none',
		evaluation_points: 0,
		input_enabled: true,
		input_kind: 'none',
		input_options: [],
		timer: { enforced: false },
		...over
	}) as RuntimeStepState;
const player = (id: string) => ({ id, name: id }) as Player;

describe('stepLayout', () => {
	it('keeps options on one board for the question and the reveal', () => {
		const choice = step({ input_kind: 'radio', input_options: ['a', 'b'] });
		expect(stepLayout(choice, false, undefined)).toBe('options');
		expect(stepLayout(choice, true, 'a')).toBe('options');
	});

	it('moves a number question to the number line only when there is a number to show', () => {
		const number = step({
			input_kind: 'number',
			evaluation_type: 'closest_number',
			media: { type_: 'video' } as RuntimeVideoMediaState
		});
		expect(stepLayout(number, false, undefined)).toBe('media');
		expect(stepLayout(number, true, 17)).toBe('number');
		expect(stepLayout(number, true, null)).toBe('media');
	});

	it('uses the sound board for audio and buzzers, and the picture stage for pictures', () => {
		expect(stepLayout(step({ input_kind: 'buzzer' }), false, null)).toBe('buzzer');
		const audio = { type_: 'audio' } as RuntimeAudioMediaState;
		const image = { type_: 'image' } as RuntimeImageMediaState;
		expect(stepLayout(step({ input_kind: 'text', media: audio }), false, null)).toBe('buzzer');
		expect(stepLayout(step({ input_kind: 'buzzer', media: image }), false, null)).toBe('media');
		expect(stepLayout(step({}), false, null)).toBe('question');
	});
});

describe('answers', () => {
	it('groups players by every option they ticked', () => {
		const picks = pickedBy(
			[
				{ player_id: 'a', value: ['x', 'y'], points: 1 },
				{ player_id: 'b', value: 'x', points: 1 },
				{ player_id: 'gone', value: 'x', points: 0 },
				{ player_id: 'c', value: null, points: 0 }
			],
			new Map(['a', 'b', 'c'].map((id) => [id, player(id)]))
		);
		expect(picks.get('x')?.map((p) => p.id)).toEqual(['a', 'b']);
		expect(picks.get('y')?.map((p) => p.id)).toEqual(['a']);
	});

	it('reads lists sent as JSON text and leaves other text alone', () => {
		expect(toList('["a","b"]')).toEqual(['a', 'b']);
		expect(toList('[not json')).toEqual(['[not json']);
	});

	it('orders repeated items without losing one', () => {
		expect(shownOrder(['b', 'a', 'b'], ['a', 'b', 'b'], true)).toEqual([1, 0, 2]);
		expect(shownOrder(['b', 'a'], ['a', 'b'], false)).toEqual([0, 1]);
		expect(shownOrder(['b', 'a'], undefined, true)).toEqual([0, 1]);
	});

	it('measures map distances', () => {
		const km = distanceMeters({ lat: 59.437, lng: 24.7536 }, { lat: 58.378, lng: 26.729 }) / 1000;
		expect(km).toBeGreaterThan(155);
		expect(km).toBeLessThan(170);
		expect(formatMeters(1234, 'en')).toBe('1.2 km');
		expect(formatMeters(850, 'en')).toBe('850 m');
	});
});

describe('playerAnswer', () => {
	it('reads numbers, lists and pins the way people do', () => {
		expect(playerAnswer(step({ input_kind: 'number' }), 12000, 'en')).toBe('12,000');
		expect(playerAnswer(step({ input_kind: 'checkbox' }), ['a', 'b'], 'en')).toBe('a · b');
		expect(playerAnswer(step({ input_kind: 'text' }), '', 'en')).toBe('–');
		const map = step({ input_kind: 'map' });
		expect(playerAnswer(map, { lat: 58, lng: 26 }, 'en')).toBe('58.00000, 26.00000');
		expect(playerAnswer(map, { lat: 58, lng: 26 }, 'en', { lat: 59, lng: 26 })).toBe('111 km');
	});

	it('gives prices a currency and picked products their name', () => {
		const price = step({ input_kind: 'number', price_mode: 'guess' });
		expect(playerAnswer(price, 2.5, 'en')).toBe('€2.50');
		const compare = step({
			input_kind: 'radio',
			calorie_mode: 'compare',
			calorie_products: [{ id: '1', title: 'Apple' }] as RuntimeStepState['calorie_products']
		});
		expect(playerAnswer(compare, '1', 'en')).toBe('Apple');
	});
});
