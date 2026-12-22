import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { locale } from '#lib/i18n.js';
import CalorieGameSetup from './CalorieGameSetup.svelte';
import StepScreen from '../tv/StepScreen.svelte';

const { goto } = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/env', () => ({ browser: true }));
beforeEach(() => {
	locale.set('en');
	goto.mockReset();
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});
it.each(['guess', 'compare', 'mixed'])(
	'creates %s calorie game without price settings',
	async (mode) => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ combinations: [{ mode, questions: 10 }] })
			})
			.mockResolvedValueOnce({ ok: true, json: async () => ({ join_code: 'ABCDE' }) });
		vi.stubGlobal('fetch', fetch);
		render(CalorieGameSetup);
		await screen.findByLabelText('Question mode');
		await fireEvent.change(screen.getByLabelText('Question mode'), { target: { value: mode } });
		await fireEvent.click(screen.getByRole('button', { name: 'Create lobby' }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/host/ABCDE'));
		expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
			game_type: 'calorie_guessing',
			host_enabled: false,
			calorie_settings: { mode, questions: 10, answer_seconds: 30, reveal_seconds: 4 }
		});
	}
);
const row = (name: string, answer: unknown, points = 0): PriceResult => ({
	player_id: name,
	player_name: name,
	answer,
	points
});
function step(over: Partial<RuntimeStepState> = {}): RuntimeStepState {
	return {
		id: 'calorie-1',
		title: 'Calories',
		input_kind: 'number',
		input_enabled: false,
		input_options: [],
		evaluation_type: 'price_closeness',
		evaluation_points: 1000,
		timer: { seconds: 30, enforced: true },
		calorie_mode: 'guess',
		calorie_products: [{ id: '0', title: 'Food', basis: '100g', detail: '', image_url: '/image' }],
		calorie_reveal: [
			{
				id: '0',
				kcal: 100,
				basis: '100g',
				captured_at: '2026-09-27',
				source_url: 'https://world.openfoodfacts.org'
			}
		],
		calorie_results: [],
		...over
	} as RuntimeStepState;
}
const everyone = ['Missing', 'Far', 'Near', 'Under', 'Over', 'Exact', 'Zero'].map(
	(id) => ({ id, name: id }) as Player
);

it('shows whole kcal with the right unit and the data licence', () => {
	const value = step({
		calorie_products: [
			{ id: '0', title: 'Juice', basis: '100ml', detail: '1 l', image_url: '/image' }
		] as RuntimeStepState['calorie_products']
	});
	const view = render(StepScreen, { step: value, displayPhase: 'answer_reveal' });
	expect(view.container.querySelector('[data-answer]')?.textContent?.trim()).toBe('100');
	expect(screen.getByText('kcal per 100 ml')).toBeTruthy();
	expect(screen.getByText('Open Food Facts · CC BY-SA')).toBeTruthy();
});

it('lists the closest guesses first and missing answers last, keeping rows on snapshots', async () => {
	const value = step({
		calorie_results: [
			row('Missing', null),
			row('Far', 900),
			row('Near', 300),
			row('Under', 99, 990),
			row('Over', 101, 990),
			row('Exact', 100, 1000),
			row('Zero', 0)
		]
	});
	const view = render(StepScreen, {
		step: value,
		players: everyone,
		displayPhase: 'answer_reveal'
	});
	const rows = () => [...view.container.querySelectorAll<HTMLElement>('.tray [data-player-id]')];
	const names = () => rows().map((node) => node.dataset.playerId);
	expect(names()).toEqual(['Exact', 'Under', 'Over', 'Zero', 'Near', 'Far', 'Missing']);
	const first = rows()[0];
	await view.rerender({
		step: { ...value, calorie_results: value.calorie_results?.map((r) => ({ ...r })) }
	});
	expect(rows()[0]).toBe(first);
});
