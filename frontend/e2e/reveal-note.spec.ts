import { expect, test, type Page } from '@playwright/test';
import { expectStageReadable } from './stage';

const PLAYERS = 'Karl Mari Tõnis Liis Jonas Anu Peeter Helena'.split(' ').map((name, i) => ({
	id: `p${i}`,
	game_id: 'note',
	name,
	status: 'connected',
	score: 0,
	avatar_kind: 'preset',
	avatar_preset_key: ['fox', 'owl', 'cat', 'bear'][i % 4]
}));
const NOTE = 'The Night Watch, Rembrandt van Rijn, 1642';
/** As long as the editor allows. */
const LONG =
	'Militia Company of District II under the Command of Captain Frans Banninck Cocq, known as The Night Watch, painted by Rembrandt van Rijn in 1642 for the great hall of the civic guard in old Amsterdam…'.padEnd(
		200,
		'.'
	);
const picture = (width: number, height: number) => ({
	type_: 'image',
	src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#7b5a3a"/><circle cx="50%" cy="50%" r="30%" fill="#e9a03b"/></svg>`)}`,
	reveal: 'none',
	reveal_state: 'idle'
});
const MUSEUMS = ['Rijksmuseum, Amsterdam', 'Louvre, Paris', 'Prado, Madrid', 'Uffizi, Florence'];
const radio = {
	input_kind: 'radio',
	input_options: MUSEUMS,
	evaluation_type: 'exact_text'
};
const text = { input_kind: 'text', evaluation_type: 'exact_text' };
const map = {
	initial_center: { lat: 52.3, lng: 4.9 },
	initial_zoom: 5,
	min_zoom: 2,
	max_zoom: 18,
	selection_mode: 'point',
	bounds: { south: 35, west: -12, north: 60, east: 25 },
	base_layer: 'light_nolabels'
};

type Case = { step: Record<string, unknown>; answer: unknown; value: unknown };
const CASES: Record<string, Case> = {
	'choice beside a wide picture': {
		step: { ...radio, media: picture(1200, 800) },
		answer: MUSEUMS[0],
		value: MUSEUMS[1]
	},
	'choice beside a tall picture': {
		step: { ...radio, media: picture(800, 1200) },
		answer: MUSEUMS[0],
		value: MUSEUMS[1]
	},
	'choice without a picture': { step: radio, answer: MUSEUMS[0], value: MUSEUMS[1] },
	'text on a wide picture': {
		step: { ...text, media: picture(1200, 800) },
		answer: MUSEUMS[0],
		value: 'Louvre'
	},
	'text on a tall picture': {
		step: { ...text, media: picture(800, 1200) },
		answer: MUSEUMS[0],
		value: 'Louvre'
	},
	'text without a picture': { step: text, answer: MUSEUMS[0], value: 'Louvre' },
	'judged without a written answer': {
		step: { ...text, evaluation_type: 'host_judged' },
		answer: null,
		value: 'Louvre'
	},
	number: {
		step: { input_kind: 'number', evaluation_type: 'closest_number' },
		answer: 1642,
		value: 1600
	},
	buzzer: {
		step: { input_kind: 'buzzer', evaluation_type: 'host_judged' },
		answer: MUSEUMS[0],
		value: null
	},
	map: {
		step: { input_kind: 'map', evaluation_type: 'map_distance', map },
		answer: { correct_point: { lat: 52.36, lng: 4.885 }, scoring_mode: 'bands', bands: [] },
		value: { lat: 48.86, lng: 2.34 }
	}
};

/** Opens the TV on a question the test makes up, and returns how to reveal its answer. */
async function openTv(page: Page, { step, answer, value }: Case, note: string) {
	const lobby = {
		id: 'note',
		run_id: 'run',
		join_code: 'NOTES',
		host_enabled: true,
		host_id: 'host',
		state: 'running',
		phase: 'question_active',
		current_step: 0,
		players: PLAYERS
	};
	const snapshot = {
		type_: 'runtime_snapshot',
		revision: 1,
		lobby,
		players: PLAYERS,
		active_step: {
			id: 'q1',
			title: 'Where is this painting?',
			has_reveal_note: true,
			input_enabled: true,
			input_options: [],
			evaluation_points: 100,
			timer: { seconds: null, enforced: false },
			...step
		},
		active_round: { number: 1, title: '', step_number: 2, step_total: 5, total: 3 },
		next_host_action: { kind: 'answer_reveal', disabled: false },
		display_phase: 'question_active',
		reviewing_history: false,
		scoreboard_visible: false,
		buzzer_active: true,
		disabled_buzzer_player_ids: [],
		submitted_player_ids: [],
		submission_count: 0,
		pending_review_count: 0,
		drawing_items: [],
		drawing_voted_player_ids: [],
		drawing_vote_count: 0,
		submissions: [],
		end_game: null
	};
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await page.route('**/api/v1/lobby/join-code/NOTES', (route) => route.fulfill({ json: lobby }));
	await page.route('**/api/v1/lobby/note/access', (route) =>
		route.fulfill({ json: { can_manage: false } })
	);
	let send = (_message: unknown) => {};
	await page.routeWebSocket('**/api/v1/game/note/host', (ws) => {
		send = (message) => ws.send(JSON.stringify(message));
		send(snapshot);
	});
	await page.goto('/host/NOTES');
	await expect(page.locator('.game-stage')).toContainText('Where is this painting?');
	return () =>
		send({
			type_: 'runtime_patch',
			base_revision: 1,
			revision: 2,
			changes: {
				lobby: { phase: 'step_complete' },
				display_phase: 'answer_reveal',
				revealed_answer: answer === null ? null : { value: answer },
				revealed_note: note,
				step_results: PLAYERS.map(({ id }, i) => ({
					player_id: id,
					value: i ? value : answer,
					points: i ? 0 : 100
				}))
			}
		});
}

const optionBoxes = (page: Page) =>
	page
		.locator('[data-option]')
		.evaluateAll((tiles) =>
			tiles.map((tile) => Object.values(tile.getBoundingClientRect().toJSON()).map(Math.round))
		);

for (const [name, question] of Object.entries(CASES))
	for (const [length, note] of [
		['short', NOTE],
		['long', LONG]
	])
		test(`${name}: a ${length} note comes with the answer`, async ({ page }, info) => {
			await page.setViewportSize({ width: 1920, height: 1080 });
			const reveal = await openTv(page, question, note);
			await expect(page.locator('[data-note]')).toHaveCount(0);
			const before = await optionBoxes(page);

			reveal();
			const shown = page.locator('[data-note]');
			await expect(shown).toHaveText(note);
			await expect(shown).toHaveCSS('opacity', '1');
			// The map's copyright line is small on purpose.
			if (name !== 'map') await expectStageReadable(page);
			expect(await optionBoxes(page), 'the answers stay where they were').toEqual(before);
			await page.waitForTimeout(700);
			await page.screenshot({ path: info.outputPath(`${name}-${length}.png`) });

			// Nothing cuts the note off or lies on top of it.
			const hidden = await shown.evaluate((node) => {
				const range = document.createRange();
				range.selectNodeContents(node);
				return [...range.getClientRects()].flatMap((line) =>
					[line.left + 2, line.right - 2].flatMap((x) =>
						[line.top + 4, line.bottom - 4].flatMap((y) => {
							const top = document.elementFromPoint(x, y);
							return top && (top === node || top.contains(node) || node.contains(top))
								? []
								: [top?.outerHTML.slice(0, 120) ?? 'outside the screen'];
						})
					)
				);
			});
			expect(hidden).toEqual([]);
			const answer = page.locator('.answer[data-answer]');
			if (await answer.count()) await expect(answer).toBeInViewport({ ratio: 1 });
		});
