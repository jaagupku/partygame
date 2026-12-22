import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { expectStageInvariant, expectStageReadable } from './stage';

const NAMES = 'Karl Mari Tõnis Liis Jonas Anu Peeter Helena Oskar Sander Riina Katariina'.split(
	' '
);
const crowd = (count: number) =>
	NAMES.slice(0, count).map((name, i) => ({
		id: `p${i}`,
		game_id: 'host-phone',
		name,
		status: 'connected',
		score: 0,
		avatar_kind: 'preset',
		avatar_preset_key: ['fox', 'owl', 'cat', 'bear'][i % 4]
	}));
const question = (over: Record<string, unknown> = {}) => ({
	id: 'q1',
	title: 'What is the capital of Australia?',
	input_kind: 'radio',
	input_enabled: true,
	input_options: ['Sydney', 'Canberra', 'Melbourne', 'Perth'],
	evaluation_type: 'exact_text',
	evaluation_points: 100,
	timer: { seconds: 60, remaining_seconds: 24, started_at: 100, enforced: false },
	...over
});
const said = (values: unknown[]) =>
	values.map((value, i) => ({ player_id: `p${i}`, value, reviewed: false }));
const given = (values: unknown[]) => ({
	submissions: said(values),
	submitted_player_ids: values.map((_, i) => `p${i}`),
	submission_count: values.length
});

/** Opens the host's phone or the TV with a game the test makes up. */
async function open(page: Page, screen: 'phone' | 'tv', changes: Record<string, unknown> = {}) {
	const players = (changes.players as ReturnType<typeof crowd>) ?? crowd(6);
	const host = { id: 'host', game_id: 'host-phone', name: 'Host', status: 'connected', score: 0 };
	const lobby = {
		id: 'host-phone',
		run_id: 'run',
		join_code: 'HOSTS',
		host_enabled: true,
		host_id: 'host',
		state: 'running',
		phase: 'question_active',
		current_step: 0,
		players: [{ ...host, isHost: true }, ...players]
	};
	let snapshot: Record<string, unknown> = {
		type_: 'runtime_snapshot',
		lobby,
		active_step: question(),
		active_round: { number: 4, title: '', step_number: 2, step_total: 5, total: 6 },
		next_item: { type_: 'step', step: question({ id: 'q2' }) },
		next_host_action: { kind: 'answer_reveal', disabled: false },
		display_phase: 'question_active',
		reviewing_history: false,
		can_review_previous: false,
		can_review_next: false,
		scoreboard_visible: false,
		buzzer_active: false,
		disabled_buzzer_player_ids: [],
		submitted_player_ids: [],
		submission_count: 0,
		pending_review_count: 0,
		drawing_items: [],
		drawing_voted_player_ids: [],
		drawing_vote_count: 0,
		submissions: [],
		end_game: null,
		...changes,
		players: lobby.players
	};
	let revision = 1;
	await page.addInitScript((player) => {
		localStorage.setItem('partygame-locale', JSON.stringify('en'));
		localStorage.setItem('playerData', JSON.stringify(player));
	}, host);
	await page.route('**/api/v1/lobby/join-code/HOSTS', (route) => route.fulfill({ json: lobby }));
	await page.route('**/api/v1/lobby/host-phone/access', (route) =>
		route.fulfill({ json: { can_manage: false } })
	);
	await page.route('**/silence.wav', (route) =>
		route.fulfill({ contentType: 'audio/wav', body: Buffer.alloc(44) })
	);
	const sent: Record<string, unknown>[] = [];
	let socket: WebSocketRoute;
	const path = screen === 'tv' ? 'host' : 'controller/host';
	await page.routeWebSocket(`**/api/v1/game/host-phone/${path}`, (ws) => {
		socket = ws;
		ws.send(JSON.stringify({ ...snapshot, revision }));
		ws.onMessage((message) => {
			const value = JSON.parse(String(message));
			sent.push(value);
			// The server takes an unknown player as "show nobody".
			if (value.type_ === 'revealed_submission') {
				const submissions = snapshot.submissions as ReturnType<typeof said>;
				const submission = submissions.find((item) => item.player_id === value.player_id);
				ws.send(JSON.stringify({ type_: 'revealed_submission', submission: submission ?? null }));
			}
		});
	});
	await page.goto(screen === 'tv' ? '/host/HOSTS' : '/play/HOSTS');
	await expect(page.locator(screen === 'tv' ? '.game-stage' : '.host')).toBeVisible();
	return {
		sent,
		update(next: Record<string, unknown>) {
			snapshot = { ...snapshot, ...next };
			revision += 1;
			socket.send(JSON.stringify({ ...snapshot, revision }));
		}
	};
}
const drawing = (w: number, h: number) => ({
	w,
	h,
	s: [
		[1, 14, 0, [60, 60, w - 60, 60, w - 60, h - 60, 60, h - 60, 60, 60]],
		[5, 10, 0, [60, 60, w - 60, h - 60]]
	]
});
/** The host phone never scrolls as a whole; only the answers do. */
async function expectFits(page: Page) {
	const box = await page
		.locator('.host')
		.evaluate((node) => [
			node.scrollHeight - node.clientHeight,
			node.scrollWidth - node.clientWidth
		]);
	expect(box).toEqual([0, 0]);
	await expect(page.locator('.tools')).toBeInViewport({ ratio: 1 });
}

for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 360, height: 640 }
])
	test.describe(`host phone ${viewport.width}×${viewport.height}`, () => {
		test.use({ viewport, isMobile: true, hasTouch: true });

		test('twelve players: names first, then answers that go on the TV and off again', async ({
			page
		}) => {
			const host = await open(page, 'phone', {
				players: crowd(12),
				host_answer: { value: 'Canberra' }
			});
			await expect(page.getByText('0 of 12')).toBeVisible();
			await expect(page.getByText('Katariina')).toBeAttached();
			await expectFits(page);
			host.update(
				given(['Canberra', 'Sydney', 'Melbourne', 'Canberra', 'Sydney', 'Canberra', 'Perth'])
			);
			await expect(page.getByText('7 of 12')).toBeVisible();
			await expect(page.getByLabel('Still waiting for').locator('li')).toHaveCount(5);
			await expectFits(page);
			const row = page.getByRole('button', { name: 'Show Mari’s answer on the TV: Sydney' });
			await row.click();
			await expect(row).toHaveAttribute('aria-pressed', 'true');
			expect(host.sent.at(-1)).toMatchObject({ type_: 'revealed_submission', player_id: 'p1' });
			// Another answer comes in: the rows above stay where they are.
			const before = await row.boundingBox();
			host.update({
				...given([
					'Canberra',
					'Sydney',
					'Melbourne',
					'Canberra',
					'Sydney',
					'Canberra',
					'Perth',
					'Sydney'
				]),
				revealed_submission: { player_id: 'p1', value: 'Sydney' }
			});
			await expect(page.getByText('8 of 12')).toBeVisible();
			expect(await row.boundingBox()).toEqual(before);
			await row.click();
			await expect(row).toHaveAttribute('aria-pressed', 'false');
		});

		test('a buzz keeps the clip and the tools where they were', async ({ page }) => {
			const step = question({
				title: 'Which classical piece is this?',
				input_kind: 'buzzer',
				input_options: [],
				evaluation_type: 'host_judged',
				media: { type_: 'audio', src: '/silence.wav', paused: false, volume: 1 }
			});
			const host = await open(page, 'phone', {
				active_step: step,
				host_answer: { value: 'Für Elise' },
				buzzer_active: true
			});
			const places = () =>
				Promise.all(['.media', '.tools'].map((part) => page.locator(part).boundingBox()));
			await expectFits(page);
			const before = await places();
			host.update({ buzzer_active: false, buzzed_player_id: 'p1' });
			await expect(page.getByRole('heading', { name: 'Mari buzzed' })).toBeVisible();
			await expectFits(page);
			expect((await places())[1]).toEqual(before[1]);
			await page.getByRole('button', { name: 'Scores' }).click();
			expect(host.sent.at(-1)).toMatchObject({ type_: 'scoreboard_visibility', visible: true });
			await page.waitForTimeout(550);
			await page.getByRole('button', { name: 'Right', exact: true }).click();
			expect(host.sent.at(-1)).toMatchObject({ type_: 'review_submission', accepted: true });
		});

		test('typed answers are judged and drawings are shown as pictures', async ({ page }) => {
			const long = 'Three kilos of cheese nobody was allowed to open on the train';
			const host = await open(page, 'phone', {
				active_step: question({ input_kind: 'text', evaluation_type: 'host_judged' }),
				...given(['Lisboa', long, 'lisbon'])
			});
			await page.getByRole('button', { name: 'Wrong: Mari' }).click();
			expect(host.sent.at(-1)).toMatchObject({ type_: 'review_submission', accepted: false });
			await expectFits(page);
			host.update({
				active_step: question({
					id: 'q2',
					title: 'Draw a cat in a hat',
					input_kind: 'drawing',
					input_options: [],
					evaluation_type: 'none'
				}),
				...given([drawing(320, 512), drawing(400, 512), drawing(512, 300)])
			});
			await expect(page.locator('.host canvas')).toHaveCount(3);
			await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();
			const [first, , third] = await page
				.locator('.host li[data-player-id]:has(canvas)')
				.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
			expect(third.top).toBeGreaterThanOrEqual(first.bottom);
			await page.getByRole('button', { name: 'Show Karl’s answer on the TV' }).click();
			expect(host.sent.at(-1)).toMatchObject({ type_: 'revealed_submission', player_id: 'p0' });
			await expectFits(page);
		});
	});

test('the TV shows the answer the host picked without moving the question', async ({ page }) => {
	const step = question({
		title: 'What is the worst souvenir you have ever brought home?',
		input_kind: 'text',
		input_options: [],
		evaluation_type: 'none'
	});
	const tv = await open(page, 'tv', { active_step: step, ...given(['Sunburn', 'Sand', 'x', 'y']) });
	const title = page.getByRole('heading', { name: step.title });
	const before = await title.boundingBox();
	for (const value of [
		'A fridge magnet of a fridge',
		'Three kilos of cheese nobody was allowed to open on the train, and a hat for a dog we do not have, bought from a man who swore that it was a very good price for a hat like that'
	]) {
		tv.update({ revealed_submission: { player_id: 'p3', value } });
		await expect(page.locator('.slot [data-shown]')).toContainText(value);
		expect(await title.boundingBox()).toEqual(before);
		await expect(page.locator('.tray')).toContainText('4 of 6');
		await expectStageReadable(page);
	}
	await page.waitForFunction(() =>
		document
			.querySelector('.slot [data-shown]')!
			.getAnimations()
			.every((animation) => animation.playState === 'finished')
	);
	await expectStageInvariant(page, ['h1', '.slot [data-shown]', '.tray']);
	tv.update({ revealed_submission: null });
	await expect(page.locator('[data-shown]')).toHaveCount(0);
});

for (const [w, h] of [
	[256, 512],
	[384, 512],
	[512, 256]
])
	test(`the TV shows a ${w}×${h} drawing in full`, async ({ page }) => {
		await open(page, 'tv', {
			active_step: question({
				title: 'Draw a cat in a hat',
				input_kind: 'drawing',
				input_options: [],
				evaluation_type: 'none'
			}),
			...given([1, 2, 3, 4]),
			revealed_submission: { player_id: 'p2', value: drawing(w, h) }
		});
		const canvas = page.locator('[data-shown] canvas');
		await expect(canvas).toBeVisible();
		await expectStageReadable(page);
		await expectStageInvariant(page, ['[data-shown] canvas', '[data-shown] h1', '.tray']);
		const [paper, text] = await Promise.all([
			canvas.boundingBox(),
			page.locator('[data-shown] .text').boundingBox()
		]);
		expect(paper!.width / paper!.height).toBeCloseTo(w / h, 1);
		expect(paper!.x + paper!.width).toBeLessThan(text!.x);
	});

for (const [kind, evaluation] of [
	['checkbox', 'multi_select_weighted'],
	['radio', 'exact_text'],
	['ordering', 'ordering_match']
])
	for (const count of [6, 8])
		test(`${count} ${kind} answers fit beside a picture`, async ({ page }) => {
			const options = [
				'Chris Hadfield',
				'Alan Shepard',
				'Michael Collins',
				'Jim Lovell',
				'Buzz Aldrin',
				'International space station',
				'Neil Armstrong',
				'Harrison Schmitt'
			].slice(0, count);
			await open(page, 'tv', {
				active_step: question({
					title: 'Moonwalkers',
					body: 'Pick everyone who has been on the Moon.\n\n> Charles Duke collects rocks.',
					input_kind: kind,
					evaluation_type: evaluation,
					input_options: options,
					media: {
						type_: 'image',
						src: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="gray"/></svg>')}`,
						reveal: 'none',
						reveal_state: 'idle'
					}
				})
			});
			await expect(page.locator('[data-option]')).toHaveCount(count);
			await expectStageReadable(page);
			const problems = await page.locator('[data-option]').evaluateAll((tiles) =>
				tiles.flatMap((tile) => {
					const box = tile.getBoundingClientRect();
					const range = document.createRange();
					range.selectNodeContents(tile.querySelector('.option') ?? tile.querySelector('p')!);
					const text = range.getBoundingClientRect();
					const fits =
						text.left >= box.left &&
						text.right <= box.right &&
						text.top >= box.top &&
						text.bottom <= box.bottom;
					return fits ? [] : [tile.getAttribute('data-option')];
				})
			);
			expect(problems).toEqual([]);
		});
