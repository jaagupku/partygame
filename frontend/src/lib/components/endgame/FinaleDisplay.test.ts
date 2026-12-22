import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FinaleDisplay from './FinaleDisplay.svelte';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

const cards: EndGameStatCard[] = [
	{
		id: 'highest_accuracy',
		label: '',
		winner_player_ids: ['p1', 'p2'],
		value: 80,
		unit: 'percent',
		answer_counts: { p1: 10, p2: 5 },
		correct_counts: { p1: 8, p2: 4 }
	},
	{ id: 'team_correct', label: '', winner_player_ids: [], value: 12, unit: 'answers' },
	{
		id: 'game_mood',
		label: '',
		winner_player_ids: [],
		value: 13,
		unit: 'uses',
		emoji: '😂',
		reaction_key: 'laugh'
	},
	{ id: 'most_wrong', label: '', winner_player_ids: ['p1'], value: 10 },
	{
		id: 'signature_reaction',
		label: '',
		winner_player_ids: ['p1'],
		value: 13,
		unit: 'uses',
		emoji: '😂',
		reaction_key: 'laugh'
	}
];
const endGame: EndGameState = {
	revealed: true,
	sequence_stage: 'stats',
	autoplay_enabled: false,
	final_standings: [],
	podium: [],
	stats_cards: cards,
	highlight_card_ids: ['highest_accuracy', 'team_correct', 'game_mood']
};

describe('finale highlights', () => {
	it('shows only the selected three cards with separate units and explicit ties', () => {
		const view = render(FinaleDisplay, {
			endGame,
			playerMap: new Map(),
			title: 'Showcase'
		});
		expect(view.container.querySelectorAll('.stat-card')).toHaveLength(3);
		expect(view.getByText('p1, p2')).toBeTruthy();
		expect(view.getByText('80%').classList.contains('stat-value')).toBe(true);
		expect(view.getByText('😂').classList.contains('stat-value')).toBe(true);
		expect(view.getByText('13 uses').classList.contains('stat-unit')).toBe(true);
		expect(view.queryByText('Most wrong')).toBeNull();
		expect(view.queryByText('Signature Reaction')).toBeNull();
	});

	it('renders an honest empty state when no facts are available', () => {
		const view = render(FinaleDisplay, {
			endGame: { ...endGame, stats_cards: [], highlight_card_ids: [] },
			playerMap: new Map()
		});
		expect(view.getByText('No Stats Yet')).toBeTruthy();
	});

	it('spells out the accuracy of a single winner', () => {
		const alone = { ...cards[0], winner_player_ids: ['p1'] };
		const view = render(FinaleDisplay, {
			endGame: { ...endGame, stats_cards: [alone], highlight_card_ids: ['highest_accuracy'] },
			playerMap: new Map()
		});
		expect(view.getByText('8 of 10 correct')).toBeTruthy();
	});

	it('ends on the standings, with shared places kept', () => {
		const entry = (id: string, place: number, score: number) => ({
			player_id: id,
			name: id,
			place,
			score
		});
		const view = render(FinaleDisplay, {
			endGame: {
				...endGame,
				sequence_stage: 'scoreboard',
				final_standings: [entry('Ann', 1, 300), entry('Bo', 1, 300), entry('Cy', 3, 100)]
			},
			playerMap: new Map()
		});
		for (const name of ['Ann', 'Bo', 'Cy']) expect(view.getByText(name)).toBeTruthy();
		expect(view.getAllByText('300')).toHaveLength(2);
		expect(view.container.querySelectorAll('.stat-card')).toHaveLength(0);
	});

	it('reveals the podium from third place up', async () => {
		vi.stubGlobal('matchMedia', () => ({
			matches: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn()
		}));
		const place = (id: string, at: number) => ({
			player_id: id,
			name: id,
			place: at,
			score: 400 - at * 100
		});
		const podium = [place('Ann', 1), place('Bo', 2), place('Cy', 3)];
		const props = (sequence_stage: EndGameState['sequence_stage']) => ({
			endGame: { ...endGame, podium, sequence_stage },
			playerMap: new Map<string, Player>()
		});
		const view = render(FinaleDisplay, props('third_place'));
		expect(view.getByText('Cy')).toBeTruthy();
		expect(view.queryByText('Bo')).toBeNull();
		await view.rerender(props('second_place'));
		expect(view.getByText('Bo')).toBeTruthy();
		expect(view.queryByText('Ann')).toBeNull();
		await view.rerender(props('first_place'));
		expect(view.getByText('Ann')).toBeTruthy();
	});
});
