import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { expectStageInvariant, expectStageReadable } from './stage';

/** Faces never leave the tray; the ones still waited for say so. */
const WAITING = '.faces li[data-waiting]';

async function display(page: Page, count = 3) {
	const players = Array.from({ length: count }, (_, i) => ({
		id: `p${i}`,
		name: `Player ${i}`,
		status: 'connected',
		score: 0,
		avatar_kind: i === 0 ? 'custom' : 'preset',
		avatar_preset_key: 'fox',
		avatar_url: i === 0 ? '/test-avatar.svg' : undefined
	}));
	const lobby = {
		id: 'waiting-test',
		run_id: 'run-1',
		join_code: 'WAIT',
		host_enabled: false,
		starter_id: 'p0',
		state: 'running',
		phase: 'question_active',
		current_step: 0,
		players
	};
	const step = {
		id: 'drawing',
		title: 'Draw something',
		input_kind: 'drawing',
		input_enabled: true,
		evaluation_type: 'favorite_vote',
		evaluation_points: 100,
		input_options: [],
		timer: { seconds: 60, remaining_seconds: 60, started_at: 100, enforced: false }
	};
	let snapshot = {
		type_: 'runtime_snapshot',
		revision: 1,
		lobby,
		players,
		active_step: step,
		display_phase: 'question_active',
		reviewing_history: false,
		can_review_previous: false,
		can_review_next: false,
		scoreboard_visible: false,
		buzzer_active: false,
		disabled_buzzer_player_ids: [],
		submitted_player_ids: [],
		price_ready_player_ids: [],
		price_reveal_remaining_seconds: null,
		submission_count: 0,
		pending_review_count: 0,
		drawing_items: [],
		drawing_voted_player_ids: [],
		drawing_vote_count: 0,
		submissions: [],
		end_game: null
	};
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await page.route('**/api/v1/lobby/join-code/WAIT', (route) => route.fulfill({ json: lobby }));
	await page.route('**/api/v1/lobby/waiting-test/access', (route) =>
		route.fulfill({ json: { can_manage: false } })
	);
	await page.route('**/test-avatar.svg', (route) =>
		route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="tomato"/></svg>'
		})
	);
	let socket: WebSocketRoute;
	await page.routeWebSocket('**/api/v1/game/waiting-test/host', (ws) => {
		socket = ws;
		ws.send(JSON.stringify(snapshot));
	});
	await page.goto('/host/WAIT');
	await expect(page.locator(WAITING)).toHaveCount(count);
	return {
		players,
		step,
		patch(changes: Record<string, unknown>) {
			const base = snapshot.revision;
			snapshot = { ...snapshot, ...changes, revision: base + 1 };
			socket.send(
				JSON.stringify({ type_: 'runtime_patch', base_revision: base, revision: base + 1, changes })
			);
		},
		snapshot(changes: Record<string, unknown>) {
			snapshot = { ...snapshot, ...changes, revision: snapshot.revision + 1 };
			socket.send(JSON.stringify(snapshot));
		},
		event(event: Record<string, unknown>) {
			socket.send(JSON.stringify(event));
		}
	};
}

test('answers, votes, reconnects and new questions update faces that never move', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const host = await display(page);
	const waiting = page.locator(WAITING);
	const faces = page.locator('.faces li');
	const a = page.locator('.faces li[data-player-id="p0"]');
	const b = page.locator('.faces li[data-player-id="p1"]');
	const spots = () =>
		faces.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().x));
	const before = await spots();
	await expect(a).toHaveAttribute('aria-label', 'Waiting for Player 0 to answer');
	await expect(a.locator('img')).toHaveAttribute('src', '/test-avatar.svg');
	host.patch({ submitted_player_ids: ['p0'], submission_count: 1 });
	await expect(a).not.toHaveAttribute('data-waiting');
	await expect(a).toHaveAttribute('aria-label', 'Player 0');
	await expect(page.locator('.tray')).toContainText('1 of 3');
	await expect(waiting).toHaveCount(2);
	expect(await spots()).toEqual(before);
	// Nobody waits for a phone that has gone, and its face stays put.
	host.event({ type_: 'player_disconnected', player_id: 'p1' });
	await expect(b).not.toHaveAttribute('data-waiting');
	host.event({ type_: 'player_connected', player_id: 'p1' });
	await expect(b).toHaveAttribute('data-waiting', 'answer');
	expect(await spots()).toEqual(before);
	host.patch({ submitted_player_ids: ['p0', 'p1', 'p2'], display_phase: 'drawing_vote' });
	await expect(page.locator('.faces li[data-waiting="vote"]')).toHaveCount(3);
	await expect(a).toHaveAttribute('aria-label', 'Waiting for Player 0 to vote');
	host.patch({ drawing_voted_player_ids: ['p1'] });
	await expect(b).not.toHaveAttribute('data-waiting');
	// A resync restores the same pending voters.
	host.snapshot({});
	await expect(waiting).toHaveCount(2);
	host.patch({ display_phase: 'answer_reveal' });
	await expect(waiting).toHaveCount(0);
	host.patch({
		active_step: { ...host.step, id: 'next', title: 'Next drawing' },
		display_phase: 'question_active',
		submitted_player_ids: [],
		submission_count: 0,
		drawing_voted_player_ids: []
	});
	await expect(waiting).toHaveCount(3);
	const title = page.getByRole('heading', { name: 'Next drawing', exact: true });
	await expect(title).toBeVisible();
	const titleBefore = await title.boundingBox();
	const step = { ...host.step, id: 'next', title: 'Next drawing' };
	host.patch({ active_step: { ...step, input_enabled: false } });
	await expect(waiting).toHaveCount(0);
	expect(await title.boundingBox()).toEqual(titleBefore);
	host.patch({ active_step: { ...step, input_enabled: true } });
	await expect(waiting).toHaveCount(3);
	expect(await title.boundingBox()).toEqual(titleBefore);
	host.patch({ scoreboard_visible: true });
	await expect(page.locator('.overlay .standings li')).toHaveCount(3);
	host.patch({ scoreboard_visible: false });
	await expect(page.locator('.overlay')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('thirty faces fit the stage and every window shows the same picture', async ({
	page
}, info) => {
	const host = await display(page, 30);
	const stage = (await page.locator('.game-stage').boundingBox())!;
	for (const face of await page.locator('.faces li').all()) {
		const box = (await face.boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(stage.x);
		expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
		expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
	}
	await expectStageReadable(page);
	await expectStageInvariant(page, ['h1', '.countdown', '.tray', '.faces li']);
	host.patch({ submitted_player_ids: ['p0'] });
	await expect(page.locator(WAITING)).toHaveCount(29);
	await expect(page.locator('.faces li')).toHaveCount(30);
	await page.screenshot({ path: info.outputPath('thirty-players.png') });
});
