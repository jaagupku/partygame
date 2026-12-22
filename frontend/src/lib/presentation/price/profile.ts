import type { PresentationProfile } from '../registry';
const asset = (name: string, prominent = false) => ({
	src: `/presentation/price/audio/${name}.wav`,
	prominent
});

export const pricePresentation: PresentationProfile = {
	gameType: 'price_guessing',
	audio: {
		music: '/presentation/price/audio/store-loop.wav',
		effects: {
			stepOpen: asset('bag'),
			timerWarning: asset('tick'),
			stepClosed: asset('register'),
			answerReveal: asset('scan', true),
			countUp: asset('count'),
			scoreboardShown: asset('receipt', true),
			finaleReveal: asset('receipt', true),
			finaleStage: asset('chime'),
			winnerPodium: asset('receipt', true),
			checkoutVictory: asset('victory', true),
			checkoutAccepted: asset('confirm')
		}
	},
	adapt(state) {
		const status = 'gameState' in state ? state.gameState : state.state;
		const variant = state.endGame?.revealed
			? 'finale'
			: status === 'waiting_for_players'
				? 'welcome'
				: state.displayPhase === 'answer_reveal'
					? 'checkout'
					: 'browse';
		const cues = [];
		if (state.endGame?.revealed && state.endGame.sequence_stage === 'first_place')
			cues.push({ name: 'checkoutVictory', key: 'winner' });
		// Ticks under the guessed price counting up; the asset leads in under `scan`.
		if (state.displayPhase === 'answer_reveal' && state.activeStep?.price_mode === 'guess')
			cues.push({ name: 'countUp', key: `${state.activeStep.id}:count-up` });
		// Only public acknowledgement of this phone's action, never a draft or room count.
		if ('gameState' in state && state.hasSubmitted && state.activeStep?.price_mode)
			cues.push({
				name: 'checkoutAccepted',
				key: `${state.activeStep.id}:accepted`,
				audience: 'personal' as const
			});
		return { variant, cues };
	}
};
