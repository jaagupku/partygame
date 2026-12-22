import { getMessages } from '#lib/i18n.js';

/** Made-up players that show how a question looks during a game. */
export function previewPlayers(): Player[] {
	return getMessages().editor.previewPlayers.map((name, index) => ({
		id: `preview-${index}`,
		name,
		game_id: 'preview',
		status: 'connected' as const,
		score: 0
	}));
}
