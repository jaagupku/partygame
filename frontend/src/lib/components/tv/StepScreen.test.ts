import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { locale } from '#lib/i18n.js';
import StepScreen from './StepScreen.svelte';

beforeEach(() => locale.set('en'));
afterEach(cleanup);

const players = ['Mari', 'Karl'].map(
	(name) => ({ id: name.toLowerCase(), name, status: 'connected' }) as Player
);
const step = (over: Partial<RuntimeStepState>) =>
	({
		id: 'q',
		title: 'Worst souvenir?',
		input_kind: 'text',
		input_enabled: true,
		input_options: [],
		evaluation_type: 'none',
		evaluation_points: 0,
		timer: { enforced: false },
		...over
	}) as RuntimeStepState;

it('puts a shown answer below the question and keeps counting the others', async () => {
	const props = { step: step({}), players, submittedIds: ['mari'] };
	const view = render(StepScreen, {
		...props,
		revealedSubmission: { player_id: 'mari', value: 'Sand' }
	});
	expect(view.container.querySelector('.slot [data-shown="mari"]')?.textContent).toContain('Sand');
	expect(screen.getByText('1 of 2')).toBeTruthy();
	await view.rerender({ revealedSubmission: undefined });
	expect(view.container.querySelector('[data-shown]')).toBeNull();
});

it('shows a drawing itself, but never before a vote on favourites is over', async () => {
	const props = {
		players,
		submittedIds: ['mari'],
		revealedSubmission: { player_id: 'mari', value: { w: 384, h: 512, s: [] } }
	};
	const view = render(StepScreen, { ...props, step: step({ input_kind: 'drawing' }) });
	expect(view.container.querySelector('[data-shown="mari"] canvas')).toBeTruthy();
	await view.rerender({ displayPhase: 'drawing_vote' });
	expect(view.container.querySelector('[data-shown]')).toBeNull();
});

it.each([undefined, { type_: 'image', src: '/a.png', reveal: 'none' } as RuntimeMediaState])(
	'shows that a buzz was right when the question has no written answer',
	async (media) => {
		const props = {
			step: step({ input_kind: 'buzzer', evaluation_type: 'host_judged', media }),
			players,
			buzzedPlayerId: 'mari',
			results: [] as StepResult[]
		};
		const view = render(StepScreen, props);
		expect(view.container.querySelector('[data-accepted]')).toBeNull();
		await view.rerender({
			displayPhase: 'answer_reveal',
			results: [
				{ player_id: 'mari', value: null, points: 5 },
				{ player_id: 'karl', value: null, points: 0 }
			]
		});
		expect(view.container.querySelector('[data-accepted]')).toBeTruthy();
		expect(screen.getAllByText('+5').length).toBe(2);
		expect(screen.getByText('Karl')).toBeTruthy();
		expect(screen.queryByText('?')).toBeNull();
	}
);

it('keeps the question mark when nobody buzzed right', () => {
	const view = render(StepScreen, {
		step: step({ input_kind: 'buzzer', evaluation_type: 'host_judged' }),
		players,
		displayPhase: 'answer_reveal',
		results: [{ player_id: 'mari', value: null, points: 0 }]
	});
	expect(view.container.querySelector('[data-accepted]')).toBeNull();
	expect(screen.getByText('?')).toBeTruthy();
});

it('keeps room for a note and fills it only on the reveal', async () => {
	const options = ['Rijksmuseum', 'Louvre'];
	const view = render(StepScreen, {
		step: step({
			input_kind: 'radio',
			input_options: options,
			evaluation_type: 'exact_text',
			has_reveal_note: true
		}),
		players,
		note: 'The Night Watch'
	});
	const room = view.container.querySelector<HTMLElement>('.room')!;
	const height = room.style.height;
	expect(height).not.toBe('');
	expect(screen.queryByText('The Night Watch')).toBeNull();
	await view.rerender({ displayPhase: 'answer_reveal', revealedAnswer: { value: options[0] } });
	expect(view.container.querySelector('[data-note]')?.textContent).toBe('The Night Watch');
	expect(view.container.querySelector('[data-correct="true"]')?.textContent).toContain(options[0]);
	expect(view.container.querySelector<HTMLElement>('.room')!.style.height).toBe(height);
});

it('shows the text large in place of the question mark, and keeps it beside the answer', async () => {
	const view = render(StepScreen, {
		step: step({
			input_kind: 'buzzer',
			evaluation_type: 'host_judged',
			body: '🍲🎁',
			body_large: true
		}),
		players
	});
	const large = () => view.container.querySelector('.panel [data-large-body]');
	expect(large()?.textContent).toContain('🍲🎁');
	expect(screen.getAllByText('🍲🎁')).toHaveLength(1);
	expect(screen.queryByText('?')).toBeNull();
	await view.rerender({ displayPhase: 'answer_reveal', revealedAnswer: { value: 'Ahjualune' } });
	expect(large()).toBeTruthy();
	expect(view.container.querySelector('[data-answer]')?.textContent).toContain('Ahjualune');
});

it('keeps the question mark when the text is not set to be large', () => {
	const view = render(StepScreen, {
		step: step({ input_kind: 'buzzer', body: '🍲🎁' }),
		players
	});
	expect(screen.getByText('?')).toBeTruthy();
	expect(view.container.querySelector('[data-large-body]')).toBeNull();
});
