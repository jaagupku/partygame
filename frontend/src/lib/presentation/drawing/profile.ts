import type { PresentationCue, PresentationProfile } from '../registry';
const asset = (name: string, prominent = false) => ({
	src: `/presentation/drawing/audio/${name}.wav`,
	prominent
});

/** From the criterion reveal through results; every showcase returns to the sketchbook. */
const JUDGING_PHASES = new Set(['criterion_reveal', 'voting', 'results']);
const PHASE_CUES: Record<string, string> = {
	writing: 'pageFlip',
	drawing: 'pencilStart',
	showcase: 'pageFlip',
	criterion_reveal: 'criterionReveal',
	voting: 'votingOpen',
	results: 'resultsReveal'
};

export const drawingPresentation: PresentationProfile = {
	gameType: 'drawing_mashup',
	variants: {
		judging: {
			music: '/presentation/drawing/audio/judging-loop.wav'
		}
	},
	audio: {
		music: '/presentation/drawing/audio/sketch-loop.wav',
		effects: {
			pageFlip: asset('page-flip'),
			pencilStart: asset('pencil'),
			criterionReveal: asset('twist', true),
			votingOpen: asset('vote-open'),
			resultsReveal: asset('results', true),
			revealVotes: asset('tally'),
			revealPoints: asset('points', true),
			revealBonuses: asset('bonus'),
			timerWarning: asset('warning'),
			timerTick: asset('tick'),
			finaleReveal: asset('fanfare', true),
			finaleStage: asset('stage'),
			winnerPodium: asset('fanfare', true),
			drawingReady: asset('confirm')
		}
	},
	adapt(state) {
		const status = 'gameState' in state ? state.gameState : state.state;
		const view = state.drawingGame;
		const phase = view?.phase ?? '';
		const variant =
			status === 'waiting_for_players'
				? 'welcome'
				: JUDGING_PHASES.has(phase)
					? 'judging'
					: 'sketchbook';
		const cues: PresentationCue[] = [];
		if (view && PHASE_CUES[phase])
			cues.push({ name: PHASE_CUES[phase], key: `${view.phase_id}:${phase}` });
		// Only the player's own accepted "done"; strokes and autosaves never make a sound.
		if (
			'gameState' in state &&
			view &&
			['writing', 'drawing', 'voting'].includes(phase) &&
			view.ready_ids.includes(state.id)
		)
			cues.push({ name: 'drawingReady', key: `${view.phase_id}:ready`, audience: 'personal' });
		return { variant, cues };
	}
};
