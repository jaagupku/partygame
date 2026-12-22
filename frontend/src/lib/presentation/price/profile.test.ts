import { describe, expect, it } from 'vitest';
import { resolvePresentation, selectPresentation } from '../registry';
import { appColorMode } from '#lib/theme.js';
import { pricePresentation } from './profile';

const state = (changes = {}) =>
	({
		gameType: 'price_guessing',
		gameState: 'running',
		runId: 'one',
		displayPhase: 'question',
		activeStep: { id: 'item', price_mode: 'guess' },
		hasSubmitted: false,
		...changes
	}) as ControllerState;

describe('department store presentation', () => {
	it('projects the same shopping stages for displays and controllers', () => {
		expect(selectPresentation(state({ gameState: 'waiting_for_players' })).variant).toBe('welcome');
		expect(selectPresentation(state()).variant).toBe('browse');
		expect(selectPresentation(state({ displayPhase: 'answer_reveal' })).variant).toBe('checkout');
		expect(
			selectPresentation({
				game_type: 'price_guessing',
				state: 'waiting_for_players'
			} as HostGameState).variant
		).toBe('welcome');
		expect(
			selectPresentation(state({ endGame: { revealed: true, sequence_stage: 'first_place' } }))
		).toMatchObject({ variant: 'finale', cues: [{ name: 'checkoutVictory', key: 'winner' }] });
	});
	it('ticks under a counting guess reveal only, once per step', () => {
		expect(selectPresentation(state()).cues).toEqual([]);
		expect(selectPresentation(state({ displayPhase: 'answer_reveal' })).cues).toEqual([
			{ name: 'countUp', key: 'item:count-up' }
		]);
		const compare = state({
			displayPhase: 'answer_reveal',
			activeStep: { id: 'pair', price_mode: 'compare' }
		});
		expect(selectPresentation(compare).cues).toEqual([]);
	});
	it('never maps room submission sounds, confirms only accepted personal actions with stable keys', () => {
		expect(pricePresentation.audio?.effects?.submissionReceived).toBeUndefined();
		expect(selectPresentation(state({ submissionCount: 4 })).cues).toEqual([]);
		const accepted = state({ hasSubmitted: true });
		expect(selectPresentation(accepted).cues).toEqual([
			{ name: 'checkoutAccepted', key: 'item:accepted', audience: 'personal' }
		]);
		expect(selectPresentation(accepted).cues).toEqual(
			selectPresentation({ ...accepted, lastRevision: 12 }).cues
		);
	});
});
