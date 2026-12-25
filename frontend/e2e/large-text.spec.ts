import { expect, test, type Page } from '@playwright/test';
import { expectStageReadable } from './stage';

const PLAYERS = ['Karl', 'Mari', 'Liis'].map((name, i) => ({
	id: `p${i}`,
	game_id: 'large',
	name,
	status: 'connected',
	score: 0,
	avatar_kind: 'preset',
	avatar_preset_key: ['fox', 'owl', 'cat'][i]
}));
const NOTE = 'The One Under the Oven, a folk tale written down by Juhan Kunder in 1885';
const LONG_TITLE =
	'Which old Estonian folk tale about a hungry little guest and a kind manor cook do these pictures tell?';
const LIST = '## Who am I?\n\n- I live under the oven\n- I empty every pot\n- I pay with a box';

type Case = { title: string; body: string; answer: string | null; note: string };
const CASES: Record<string, Case> = {
	'emojis, answer': { title: 'Which tale?', body: '👨‍🍳🍲🧙‍♂️🎁', answer: 'Ahjualune', note: '' },
	'emojis, everything': { title: LONG_TITLE, body: '👨‍🍳🍲🧙‍♂️🎁', answer: 'Ahjualune', note: NOTE },
	'emojis, tick': { title: 'Which tale?', body: '🔥🍲🎁', answer: null, note: '' },
	'list, answer': { title: LONG_TITLE, body: LIST, answer: 'Ahjualune', note: '' },
	'sentence, answer': {
		title: 'Which tale?',
		body: 'A little man lives under the oven and empties the pot of the manor cook three times.',
		answer: 'The One Under the Oven',
		note: ''
	}
};

async function openTv(page: Page, { title, body, answer, note }: Case) {
	const lobby = {
		id: 'large',
		run_id: 'run',
		join_code: 'LARGE',
		host_enabled: true,
		host_id: 'host',
		state: 'running',
		phase: 'question_active',
		current_step: 0,
		players: PLAYERS
	};
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await page.route('**/api/v1/lobby/join-code/LARGE', (route) => route.fulfill({ json: lobby }));
	await page.route('**/api/v1/lobby/large/access', (route) =>
		route.fulfill({ json: { can_manage: false } })
	);
	let send = (_message: unknown) => {};
	await page.routeWebSocket('**/api/v1/game/large/host', (ws) => {
		send = (message) => ws.send(JSON.stringify(message));
		send({
			type_: 'runtime_snapshot',
			revision: 1,
			lobby,
			players: PLAYERS,
			active_step: {
				id: 'q1',
				title,
				body,
				body_large: true,
				has_reveal_note: Boolean(note),
				input_kind: 'buzzer',
				input_enabled: true,
				input_options: [],
				evaluation_type: 'host_judged',
				evaluation_points: 1,
				timer: { seconds: null, enforced: false }
			},
			active_round: { number: 3, title: 'Tales', step_number: 3, step_total: 3, total: 3 },
			next_host_action: { kind: 'answer_reveal', disabled: false },
			display_phase: 'question_active',
			reviewing_history: false,
			scoreboard_visible: false,
			buzzer_active: true,
			buzzed_player_id: 'p0',
			disabled_buzzer_player_ids: [],
			submitted_player_ids: [],
			submission_count: 0,
			pending_review_count: 0,
			drawing_items: [],
			drawing_voted_player_ids: [],
			drawing_vote_count: 0,
			submissions: [],
			end_game: null
		});
	});
	await page.goto('/host/LARGE');
	await expect(page.locator('.game-stage')).toContainText(title);
	return () =>
		send({
			type_: 'runtime_patch',
			base_revision: 1,
			revision: 2,
			changes: {
				lobby: { phase: 'step_complete' },
				display_phase: 'answer_reveal',
				revealed_answer: answer === null ? null : { value: answer },
				revealed_note: note || null,
				step_results: PLAYERS.map(({ id }, i) => ({
					player_id: id,
					value: null,
					points: i ? 0 : 1
				}))
			}
		});
}

/** What the panel cuts off, or lets run into something else. */
const problems = (page: Page) =>
	page.locator('.panel.clue').evaluate((panel) => {
		const frame = panel.getBoundingClientRect();
		const large = panel.querySelector('[data-large-body]')!;
		const found: string[] = [];
		if (large.scrollHeight > large.clientHeight + 1)
			found.push(`cut off: ${large.scrollHeight} in ${large.clientHeight}`);
		if (large.scrollWidth > large.clientWidth + 1) found.push('too wide');
		let bottom = frame.top;
		for (const child of panel.children) {
			const box = child.getBoundingClientRect();
			if (box.top < bottom - 1 || box.bottom > frame.bottom + 1)
				found.push(`${child.className} does not fit`);
			bottom = box.bottom;
		}
		return found;
	});

for (const [name, question] of Object.entries(CASES))
	test(`large text: ${name}`, async ({ page }, info) => {
		await page.setViewportSize({ width: 1920, height: 1080 });
		const reveal = await openTv(page, question);
		await expect(page.locator('[data-large-body]')).toHaveCount(1);
		await page.evaluate(() => document.fonts.ready);
		expect(await problems(page)).toEqual([]);
		await expectStageReadable(page);
		await page.screenshot({ path: info.outputPath('question.png') });

		reveal();
		await expect(
			page.locator(question.answer ? '[data-answer]' : '.panel.clue .check')
		).toBeVisible();
		await page.waitForTimeout(900);
		expect(await problems(page)).toEqual([]);
		await expectStageReadable(page);
		await page.screenshot({ path: info.outputPath('reveal.png') });
	});
