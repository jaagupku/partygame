import type { PresentationProfile } from '../registry';
const asset = (name: string, prominent = false) => ({
	src: `/presentation/calorie/audio/${name}.wav`,
	prominent
});

export const caloriePresentation: PresentationProfile = {
	gameType: 'calorie_guessing',
	audio: {
		music: '/presentation/calorie/audio/studio-loop.wav',
		effects: {
			stepOpen: asset('whistle'),
			timerWarning: asset('interval'),
			stepClosed: asset('stop'),
			answerReveal: asset('reveal', true),
			countUp: asset('count'),
			scoreboardShown: asset('milestone', true),
			finaleReveal: asset('milestone', true),
			finaleStage: asset('stage'),
			classComplete: asset('complete', true),
			calorieAccepted: asset('confirm')
		}
	},
	adapt(state) {
		const status = 'gameState' in state ? state.gameState : state.state;
		const variant = state.endGame?.revealed
			? 'finale'
			: status === 'waiting_for_players'
				? 'welcome'
				: state.displayPhase === 'answer_reveal'
					? 'reveal'
					: 'thinking';
		const cues = [];
		if (state.endGame?.revealed && state.endGame.sequence_stage === 'first_place')
			cues.push({ name: 'classComplete', key: 'class-complete' });
		// Ticks under the calorie count climbing; the asset leads in under `reveal`.
		if (state.displayPhase === 'answer_reveal' && state.activeStep?.calorie_mode === 'guess')
			cues.push({ name: 'countUp', key: `${state.activeStep.id}:count-up` });
		if ('gameState' in state && state.hasSubmitted && state.activeStep?.calorie_mode)
			cues.push({
				name: 'calorieAccepted',
				key: `${state.activeStep.id}:accepted`,
				audience: 'personal' as const
			});
		return { variant, cues };
	}
};
