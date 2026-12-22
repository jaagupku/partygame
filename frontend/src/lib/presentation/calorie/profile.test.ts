import { describe, expect, it } from 'vitest';
import { resolvePresentation, selectPresentation } from '../registry';
import { appColorMode } from '#lib/theme.js';
import { caloriePresentation } from './profile';

const state = (changes = {}) =>
	({
		gameType: 'calorie_guessing',
		gameState: 'running',
		runId: 'one',
		displayPhase: 'question',
		activeStep: { id: 'item', calorie_mode: 'guess' },
		hasSubmitted: false,
		...changes
	}) as ControllerState;

describe('retro studio presentation', () => {
	it('projects the same studio stages for displays and controllers', () => {
		expect(selectPresentation(state({ gameState: 'waiting_for_players' })).variant).toBe('welcome');
		expect(selectPresentation(state()).variant).toBe('thinking');
		expect(selectPresentation(state({ displayPhase: 'answer_reveal' })).variant).toBe('reveal');
		expect(
			selectPresentation({
				game_type: 'calorie_guessing',
				state: 'waiting_for_players'
			} as HostGameState).variant
		).toBe('welcome');
		expect(
			selectPresentation(state({ endGame: { revealed: true, sequence_stage: 'first_place' } }))
		).toMatchObject({
			variant: 'finale',
			cues: [{ name: 'classComplete', key: 'class-complete' }]
		});
	});
	it('ticks under a counting guess reveal only, once per step', () => {
		expect(selectPresentation(state()).cues).toEqual([]);
		expect(selectPresentation(state({ displayPhase: 'answer_reveal' })).cues).toEqual([
			{ name: 'countUp', key: 'item:count-up' }
		]);
		const compare = state({
			displayPhase: 'answer_reveal',
			activeStep: { id: 'pair', calorie_mode: 'compare' }
		});
		expect(selectPresentation(compare).cues).toEqual([]);
	});
	it('never maps room submission sounds, confirms only accepted personal actions with stable keys', () => {
		expect(caloriePresentation.audio?.effects?.submissionReceived).toBeUndefined();
		expect(selectPresentation(state({ submissionCount: 4 })).cues).toEqual([]);
		const accepted = state({ hasSubmitted: true });
		expect(selectPresentation(accepted).cues).toEqual([
			{ name: 'calorieAccepted', key: 'item:accepted', audience: 'personal' }
		]);
		expect(selectPresentation(accepted).cues).toEqual(
			selectPresentation({ ...accepted, lastRevision: 12 }).cues
		);
	});
});
