import { expect, it } from 'vitest';
import { standings } from './standings';

const player = (id: string, score: number, isHost = false) =>
	({ id, name: id, score, isHost }) as Player;

it('ranks players, shares places on a tie and leaves the host out', () => {
	const rows = standings(
		[player('h', 999, true), player('a', 5), player('b', 9), player('c', 5)],
		new Map()
	);
	expect(rows.map((row) => [row.id, row.place, row.gained])).toEqual([
		['b', 1, 0],
		['a', 2, 0],
		['c', 2, 0]
	]);
});

it('shows points gained and who moved up since the last look', () => {
	const before = new Map([
		['a', 100],
		['b', 50]
	]);
	const rows = standings([player('a', 100), player('b', 150)], before);
	expect(rows[0]).toMatchObject({ id: 'b', gained: 100, rose: true });
	expect(rows[1]).toMatchObject({ id: 'a', gained: 0, rose: false });
});
