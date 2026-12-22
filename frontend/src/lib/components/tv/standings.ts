export type Standing = {
	id: string;
	player: Player;
	score: number;
	place: number;
	/** Change since the last time the standings were on screen. */
	gained: number;
	rose: boolean;
};

const placed = (rows: { id: string; score: number }[]) => {
	const sorted = rows.toSorted((a, b) => b.score - a.score);
	return new Map(
		sorted.map((row) => [row.id, sorted.findIndex((other) => other.score === row.score) + 1])
	);
};

/** Ranks players; equal scores share a place. `before` holds the scores last shown. */
export function standings(players: Player[], before: Map<string, number>): Standing[] {
	const playing = players.filter((player) => !player.isHost);
	const now = placed(playing);
	const then = placed(
		playing.map((player) => ({ id: player.id, score: before.get(player.id) ?? player.score }))
	);
	return playing
		.map((player) => ({
			id: player.id,
			player,
			score: player.score,
			place: now.get(player.id)!,
			gained: player.score - (before.get(player.id) ?? player.score),
			rose: now.get(player.id)! < then.get(player.id)!
		}))
		.toSorted((a, b) => a.place - b.place);
}
