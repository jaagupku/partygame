import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locale } from '#lib/i18n.js';
import HostStep from './HostStep.svelte';

const players = ['Mari', 'Karl', 'Anu'].map(
	(name) => ({ id: name.toLowerCase(), name, status: 'connected', score: 0 }) as Player
);
const host = { id: 'host', name: 'Host', isHost: true } as Player;
const question = (over: Partial<RuntimeStepState> = {}) =>
	({
		id: 'q1',
		title: 'How many?',
		input_kind: 'number',
		input_enabled: true,
		input_options: [],
		evaluation_type: 'exact_number',
		evaluation_points: 100,
		timer: { enforced: false },
		...over
	}) as RuntimeStepState;
const said = (player_id: string, value: unknown, reviewed = false) => ({
	player_id,
	value,
	reviewed
});

function setup(over: Partial<ControllerState> = {}, pendingIds: string[] = []) {
	const submissions = over.submissions ?? [];
	const game = {
		id: 'host',
		players: [host, ...players],
		lobbyPhase: 'question_active',
		displayPhase: 'question_active',
		activeStep: question(),
		nextHostAction: { kind: 'answer_reveal', disabled: false },
		submittedPlayerIds: submissions.map((item) => item.player_id),
		disabledBuzzerPlayerIds: [],
		drawingVotedPlayerIds: [],
		reviewingHistory: false,
		scoreboardVisible: false,
		buzzerActive: false,
		...over
	} as ControllerState;
	const props = { game, pendingIds, send: vi.fn(), onNext: vi.fn(), onReview: vi.fn() };
	const view = render(HostStep, props);
	const missing = () =>
		[...view.container.querySelectorAll('[aria-label="Still waiting for"] li')].map((node) =>
			node.textContent?.trim()
		);
	const rows = () => [...view.container.querySelectorAll<HTMLElement>('li:has(.answer)')];
	const update = (changes: Partial<ControllerState>) =>
		view.rerender({ game: { ...game, ...changes } as ControllerState });
	return { ...props, view, missing, rows, update };
}

beforeEach(() => locale.set('en'));
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe('answers on the host phone', () => {
	it('tells the host the note while the question is still open', () => {
		setup({ hostAnswer: { value: 'Rijksmuseum' }, hostNote: 'The Night Watch' });
		expect(screen.getByRole('heading', { name: 'Rijksmuseum' })).toBeTruthy();
		expect(screen.getByText('The Night Watch')).toBeTruthy();
	});

	it('names everyone until the first answer, then lists answers beside who is missing', async () => {
		const { missing, rows, update } = setup();
		expect(screen.getByText('0 of 3')).toBeTruthy();
		expect(missing()).toHaveLength(3);
		expect(rows()).toHaveLength(0);
		await update({
			submissions: [said('karl', 15), said('mari', 1700)],
			submittedPlayerIds: ['karl', 'mari']
		});
		expect(screen.getByText('2 of 3')).toBeTruthy();
		expect(missing()).toHaveLength(1);
		expect(rows().map((row) => row.dataset.playerId)).toEqual(['karl', 'mari']);
		expect(rows()[0].textContent).toContain('15');
	});

	it('shows an answer on the TV and takes it off again', async () => {
		const { send, update } = setup({ submissions: [said('karl', 15)] });
		await fireEvent.click(screen.getByRole('button', { name: 'Show Karl’s answer on the TV: 15' }));
		expect(send).toHaveBeenLastCalledWith({ type_: 'revealed_submission', player_id: 'karl' });
		await update({ revealedSubmission: { player_id: 'karl', value: 15 } });
		const shown = screen.getByRole('button', { pressed: true, name: /Karl/ });
		await fireEvent.click(shown);
		// Without a player the server clears the answer.
		expect(send).toHaveBeenLastCalledWith({ type_: 'revealed_submission' });
	});

	it('keeps the list on the reveal, without the TV control the reveal has no room for', () => {
		const { rows } = setup({
			displayPhase: 'answer_reveal',
			submissions: [said('karl', 15)],
			nextHostAction: { kind: 'next_question', disabled: false }
		});
		expect(rows()).toHaveLength(1);
		expect(rows()[0].querySelector('button')).toBeNull();
	});

	it('gives Right and Wrong only when the host judges', () => {
		const { rows, onReview } = setup({
			activeStep: question({ input_kind: 'text', evaluation_type: 'host_judged' }),
			submissions: [said('karl', 'Lisboa'), said('mari', 'Porto', true)]
		});
		fireEvent.click(screen.getByRole('button', { name: 'Right: Karl' }));
		expect(onReview).toHaveBeenCalledWith('karl', true);
		expect(
			within(rows()[1]).getByRole<HTMLButtonElement>('button', { name: 'Right: Mari' }).disabled
		).toBe(true);
		cleanup();
		setup({ submissions: [said('karl', 15)] });
		expect(screen.queryByRole('button', { name: /^Right/ })).toBeNull();
	});

	it('moves on from questions without points, which have no reveal', () => {
		const unscored = question({ input_kind: 'text', evaluation_type: 'none' });
		setup({
			activeStep: unscored,
			submissions: [said('karl', 'Sunburn')],
			nextItem: { type_: 'step', step: question({ id: 'q2' }) }
		});
		expect(screen.getByRole('button', { name: 'Next question' })).toBeTruthy();
		expect(screen.getByText('Sunburn')).toBeTruthy();
		cleanup();
		setup({ activeStep: unscored });
		expect(screen.getByRole('button', { name: 'Final results' })).toBeTruthy();
	});

	it('never tells the host who drew what when a favourite is voted on', async () => {
		const drawing = { w: 384, h: 512, s: [] };
		const { rows, missing, update } = setup({
			activeStep: question({ input_kind: 'drawing', evaluation_type: 'favorite_vote' }),
			submissions: [said('karl', drawing), said('mari', drawing)]
		});
		expect(rows()).toHaveLength(0);
		expect(missing()).toHaveLength(1);
		// Only people who drew can vote, so nobody waits for the third.
		await update({ displayPhase: 'drawing_vote', drawingVotedPlayerIds: ['karl'] });
		expect(screen.getByText('1 of 2')).toBeTruthy();
		expect(missing()).toHaveLength(1);
		expect(missing()[0]).toContain('Mari');
	});
});

describe('a buzz', () => {
	const buzz: Partial<ControllerState> = {
		activeStep: question({
			input_kind: 'buzzer',
			evaluation_type: 'host_judged',
			media: { type_: 'audio', src: '/a.mp3', paused: false } as RuntimeAudioMediaState
		}),
		buzzerActive: true
	};

	it('keeps the clip and the tools, and ignores a tap meant for the button before it', async () => {
		vi.useFakeTimers();
		const { update, onReview, onNext, send } = setup(buzz);
		await update({ ...buzz, buzzerActive: false, buzzedPlayerId: 'mari' });
		expect(screen.getByText('Mari buzzed')).toBeTruthy();
		for (const name of ['Pause', 'Back', 'Restart', 'Scores', 'Points'])
			expect(screen.getByRole('button', { name })).toBeTruthy();
		const right = screen.getByRole('button', { name: 'Right' });
		await fireEvent.click(right);
		expect(onReview).not.toHaveBeenCalled();
		vi.advanceTimersByTime(600);
		await fireEvent.click(right);
		expect(onReview).toHaveBeenCalledWith('mari', true);
		// The same goes for the button that comes back after the verdict.
		await update({ ...buzz, buzzedPlayerId: undefined });
		const next = screen.getByRole('button', { name: 'Show answer' });
		await fireEvent.click(next);
		expect(onNext).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
		expect(send).toHaveBeenCalledWith({ type_: 'media_playback', paused: true });
	});
});
