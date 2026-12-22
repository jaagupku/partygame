import { afterEach, describe, expect, it } from 'vitest';
import {
	registerPresentation,
	resolvePresentation,
	selectPresentation,
	type PresentationProfile
} from './registry';
const cleanups: (() => void)[] = [];
const profile: PresentationProfile = {
	gameType: 'drawing_mashup',
	variants: { receipt: { music: null } },
	adapt: () => ({ variant: 'receipt' })
};
afterEach(() => {
	cleanups.reverse().forEach((fn) => fn());
	cleanups.length = 0;
});
describe('presentation profiles', () => {
	it('leaves missing profiles and trivia untouched, resolves authoritative identities', () => {
		expect(resolvePresentation('trivia')).toBeUndefined();
		expect(resolvePresentation('unknown')).toBeUndefined();
		cleanups.push(registerPresentation(profile, { replace: true }));
		expect(
			selectPresentation({
				gameType: 'drawing_mashup',
				runId: 'r2',
				gameState: 'running'
			} as ControllerState)
		).toMatchObject({ profile, runId: 'r2', variant: 'receipt' });
		expect(
			selectPresentation({ game_type: 'trivia', run_id: 'r3' } as HostGameState).profile
		).toBeUndefined();
	});
	it('rejects duplicates unless a test replaces a profile, then restores the original', () => {
		const original = resolvePresentation('price_guessing');
		const fake = { ...profile, gameType: 'price_guessing' as const };
		expect(() => registerPresentation(fake)).toThrow('already registered');
		const restore = registerPresentation(fake, { replace: true });
		expect(resolvePresentation('price_guessing')).toBe(fake);
		restore();
		expect(resolvePresentation('price_guessing')).toBe(original);
	});
});
