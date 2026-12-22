import { test, expect, type Page, type Browser, type BrowserContext } from '@playwright/test';
import { expectStageInvariant, expectStageReadable } from './stage';

test.use({ actionTimeout: 10_000 });

/** Small, tall and wide phones: each one draws on the largest canvas that fits its screen. */
const PHONES = [
	{ width: 390, height: 844 },
	{ width: 360, height: 640 },
	{ width: 412, height: 915 },
	{ width: 768, height: 1024 },
	{ width: 320, height: 568 }
];
const WAITING = '.faces li[data-waiting]';

async function room(browser: Browser, display: Page, count: number) {
	await display.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await display.goto('/create?game=drawing_mashup');
	const created = display.waitForResponse((r) => r.url().endsWith('/api/v1/lobby/create'));
	await display.getByRole('button', { name: 'Create lobby', exact: true }).click();
	const lobby = await (await created).json();
	const contexts: BrowserContext[] = [];
	const pages: Page[] = [];
	const ids: string[] = [];
	const snapshots: Record<string, unknown>[][] = [];
	for (let i = 0; i < count; i++) {
		const context = await browser.newContext({
			baseURL: new URL(display.url()).origin,
			viewport: PHONES[i]
		});
		contexts.push(context);
		await context.addInitScript(() =>
			localStorage.setItem('partygame-locale', JSON.stringify('en'))
		);
		const joined = await context.request.post('/api/v1/lobby/join', {
			data: { join_code: lobby.join_code, player_name: `Artist ${i}` }
		});
		expect(joined.ok()).toBeTruthy();
		const { player } = await joined.json();
		ids.push(player.id);
		const page = await context.newPage();
		await page.goto('/api/health');
		await page.evaluate((p) => localStorage.setItem('playerData', JSON.stringify(p)), player);
		const frames: Record<string, unknown>[] = [];
		snapshots.push(frames);
		page.on('websocket', (ws) =>
			ws.on('framereceived', (frame) => {
				try {
					const msg = JSON.parse(String(frame.payload));
					if (msg.type_ === 'runtime_snapshot') frames.push(msg);
				} catch {
					/* Non-JSON messages are not runtime frames. */
				}
			})
		);
		await page.goto(`/play/${lobby.join_code}`);
		pages.push(page);
	}
	await expect
		.poll(() => {
			const latest = snapshots[0].at(-1) as { players?: { status: string }[] } | undefined;
			return latest?.players?.filter((player) => player.status === 'connected').length ?? 0;
		})
		.toBe(count);
	await pages[0].getByRole('button', { name: 'Start game', exact: true }).click();
	await expect(pages[0].getByLabel('Topic to draw', { exact: true })).toBeVisible();
	return { lobby, contexts, pages, ids, snapshots };
}

async function finishPhase(page: Page) {
	const phase = await page.locator('[data-drawing-phase]').getAttribute('data-drawing-phase');
	await page.getByRole('button', { name: 'Organizer controls', exact: true }).click();
	await page.getByRole('button', { name: 'End this phase', exact: true }).click();
	await page.getByRole('button', { name: 'Tap again to end it', exact: true }).click();
	await expect
		.poll(() =>
			page
				.locator('[data-drawing-phase]')
				.evaluateAll((nodes) => nodes[0]?.getAttribute('data-drawing-phase') ?? null)
		)
		.not.toBe(phase);
}

const stageOf = (display: Page, phase: string) =>
	display.locator(`[data-drawing-stage="${phase}"]`);

/** Ends introductions and voting early. */
async function skipToResults(display: Page, phone: Page) {
	while (!(await stageOf(display, 'results').count())) await finishPhase(phone);
}

async function organizer(page: Page, action: 'Pause' | 'Resume') {
	await page.getByRole('button', { name: 'Organizer controls', exact: true }).click();
	await page.getByRole('button', { name: action, exact: true }).click();
	await page.getByRole('button', { name: 'Close', exact: true }).click();
}

async function draw(page: Page) {
	const canvas = page.locator('canvas.drawing-input-canvas');
	const box = await canvas.boundingBox();
	expect(box).not.toBeNull();
	await page.mouse.move(box!.x + 35, box!.y + 35);
	await page.mouse.down();
	await page.mouse.move(box!.x + 120, box!.y + 100, { steps: 12 });
	await page.mouse.up();
	await expect(page.getByRole('status', { name: '' }).filter({ hasText: 'Saved' })).toBeVisible();
}

for (const count of [3, 5]) {
	test(`${count} players: private queues, voting, gallery, and rematch`, async ({
		browser,
		page
	}, info) => {
		test.setTimeout(180_000);
		const game = await room(browser, page, count);
		try {
			for (let i = 0; i < count; i++) {
				await game.pages[i].getByLabel('Topic to draw', { exact: true }).fill(`A broad topic ${i}`);
				await game.pages[i]
					.getByLabel('Plot twist to vote on', { exact: true })
					.fill(`Surprise criterion ${i}`);
				await game.pages[i].getByRole('button', { name: 'Done', exact: true }).click();
				if (i === 0) await expect(page.locator(WAITING)).toHaveCount(count - 1);
			}
			const drawings = count < 5 ? 2 : 3;
			// The shared display keeps the drawing clock, pacing and unfinished artists on screen.
			await expect(page.locator('.countdown')).toBeVisible();
			await expect(page.getByText(`Drawing 1 of ${drawings}`, { exact: true })).toBeVisible();
			await expect(page.locator(WAITING)).toHaveCount(count);
			await page.screenshot({ path: info.outputPath('drawing-display.png') });
			const shapes = new Map<string, number>();
			for (let i = 0; i < count; i++) {
				const phone = game.pages[i];
				await expect(phone.getByRole('navigation', { name: 'Your drawings' })).toBeVisible();
				const snapshot = game.snapshots[i].at(-1) as unknown as {
					drawing_game: { assignments: { topic: { text: string }; criterion: null }[] };
					drawing_private: object;
				};
				expect(snapshot.drawing_private).toEqual({});
				// The canvas reaches the edge of its area, and everything stays on one screen.
				const area = (await phone.locator('.drawing-input-area').boundingBox())!;
				const shell = (await phone.locator('.drawing-input-shell').boundingBox())!;
				expect(Math.min(area.width - shell.width, area.height - shell.height)).toBeLessThanOrEqual(
					2
				);
				expect(shell.width * shell.height).toBeGreaterThan(0.9 * area.width * area.height);
				expect(shell.height).toBeGreaterThan(phone.viewportSize()!.height * 0.38);
				await expect(phone.locator('.drawing-tool-actions')).toBeInViewport({ ratio: 1 });
				expect(
					await phone.evaluate(() => [
						document.documentElement.scrollWidth <= innerWidth,
						document.documentElement.scrollHeight <= innerHeight
					])
				).toEqual([true, true]);
				shapes.set(game.ids[i], shell.width / shell.height);
				await phone.screenshot({ path: info.outputPath(`phone-drawing-${i}.png`) });
				expect(snapshot.drawing_game.assignments).toHaveLength(drawings);
				expect(
					snapshot.drawing_game.assignments.every(
						(a) => a.topic.text !== `A broad topic ${i}` && a.criterion === null
					)
				).toBeTruthy();
				for (let d = 0; d < drawings; d++) {
					await phone
						.getByRole('navigation', { name: 'Your drawings' })
						.getByRole('button')
						.nth(d)
						.click();
					await draw(phone);
				}
				if (i === 0) {
					await phone.reload();
					const queue = phone
						.getByRole('navigation', { name: 'Your drawings' })
						.getByRole('button');
					await expect(queue.first()).toHaveAccessibleName(/✓/);
					await queue.last().click();
					await expect(phone.getByRole('button', { name: 'Done', exact: true })).toBeEnabled();
				}
				await phone.getByRole('button', { name: 'Done', exact: true }).click();
			}
			let showcased: number[][] = [];
			for (let topic = 0; topic < count; topic++) {
				if (topic === 0) {
					// Showcase: topic and artwork, criterion sealed, no ballot anywhere.
					await expect(stageOf(page, 'showcase')).toBeVisible();
					await expect(page.locator('.secret')).toBeVisible();
					await expect(page.locator('[data-artwork-id] canvas').first()).toBeVisible();
					const showcase = (
						game.snapshots[0].at(-1) as unknown as { drawing_game: DrawingGameView }
					).drawing_game;
					if (showcase.phase === 'showcase') expect(showcase.matchup!.criterion).toBeNull();
					for (const phone of game.pages)
						await expect(phone.locator('button.drawing-choice')).toHaveCount(0);
					const arts = page.locator('[data-artwork-id]');
					const places = () =>
						arts.evaluateAll((nodes) =>
							nodes.map((node) => {
								const { x, y, width, height } = node.getBoundingClientRect();
								return [x, y, width, height].map(Math.round);
							})
						);
					showcased = await places();
					// Paper on the TV has the shape of the phone that drew it.
					const ratios = await arts
						.locator('.drawing-display')
						.evaluateAll((nodes) => nodes.map((node) => node.clientWidth / node.clientHeight));
					for (const ratio of ratios)
						expect(
							[...shapes.values()].some((shape) => Math.abs(shape - ratio) < 0.03),
							`TV paper ${ratio} matches one of ${[...shapes.values()]}`
						).toBe(true);
					await page.screenshot({ path: info.outputPath('showcase.png') });
					await expect(page.locator('.criterion')).toBeVisible({ timeout: 15_000 });
					await page.screenshot({ path: info.outputPath('criterion-reveal.png') });
				}
				const voters = [];
				for (const phone of game.pages) {
					const blocked = phone.getByRole('heading', {
						name: 'You sit this vote out',
						exact: true
					});
					await expect(phone.locator('.ballot').or(blocked)).toBeVisible();
					if (await blocked.isVisible()) {
						await expect(phone.locator('button.drawing-choice')).toHaveCount(0);
						await expect(phone.getByRole('button', { name: 'Done', exact: true })).toHaveCount(0);
					} else voters.push(phone);
				}
				for (const [index, phone] of voters.entries()) {
					await phone
						.locator('button.drawing-choice:not(:disabled)')
						.nth(index % drawings)
						.click();
					await expect(phone.locator('button.drawing-choice.selected')).toHaveCount(1);
					for (const label of ['Commend the topic (+10)', 'Commend the criterion (+10)']) {
						const thumb = phone.getByRole('button', { name: label, exact: true });
						if (await thumb.count()) {
							await thumb.click();
							await expect(thumb).toHaveAttribute('aria-pressed', 'true');
						}
					}
					if (index === 0) await phone.screenshot({ path: info.outputPath('phone-voting.png') });
					await phone.getByRole('button', { name: 'Done', exact: true }).click();
				}
				await expect(stageOf(page, 'results')).toBeVisible();
				if (topic === 0) {
					const arts = page.locator('[data-artwork-id]');
					const points = arts.locator('.points');
					const names = arts.locator('.artist');
					await expect(points.first()).toBeVisible({ timeout: 15_000 });
					await organizer(game.pages[0], 'Pause');
					await expect(page.getByText('Paused', { exact: true })).toBeVisible();
					const frozen = await points.allTextContents();
					await page.waitForTimeout(400);
					expect(await points.allTextContents()).toEqual(frozen);
					// A phone never gives the points away before the TV has.
					await game.pages[1].reload();
					await expect(
						game.pages[1].getByRole('heading', { name: 'Look at the TV' })
					).toBeVisible();
					await organizer(game.pages[0], 'Resume');
					const { matchup } = (
						game.snapshots[0].at(-1) as unknown as { drawing_game: DrawingGameView }
					).drawing_game;
					await expect(names).toHaveCount(drawings);
					for (const artwork of matchup!.drawings)
						await expect(page.locator(`[data-artwork-id="${artwork.id}"] .points`)).toHaveText(
							artwork.points ? `+${artwork.points}` : '0'
						);
					for (const vote of matchup!.revealed_votes!)
						await expect(
							page.locator(
								`[data-artwork-id="${vote.drawing_id}"] [data-voter-id="${vote.voter_id}"]`
							)
						).toBeVisible();
					expect(matchup!.drawings.reduce((sum, art) => sum + art.points, 0)).toBe(1000);
					// Results never move the drawings away from where they were shown.
					expect(
						await arts.evaluateAll((nodes) =>
							nodes.map((node) => {
								const { x, y, width, height } = node.getBoundingClientRect();
								return [x, y, width, height].map(Math.round);
							})
						)
					).toEqual(showcased);
					for (const box of await arts.all()) await expect(box).toBeInViewport({ ratio: 0.99 });
					await expectStageReadable(page);
					await page.screenshot({ path: info.outputPath('voting-results.png') });
					await game.pages[0].screenshot({
						path: info.outputPath('controller-results.png'),
						fullPage: true
					});
				}
				if (topic === 0 && count === 3) {
					// Let the real server deadline advance the game after the final summary.
					await expect(stageOf(page, 'results')).toHaveCount(0, { timeout: 20_000 });
				} else await finishPhase(game.pages[0]);
			}
			const gallery = page.getByRole('complementary', { name: 'Drawing gallery' });
			await expect(gallery).toBeVisible({ timeout: 35_000 });
			await expect(gallery.locator('canvas')).toBeVisible();
			const standings = page.locator('.standings ol');
			await expect(standings.locator('li')).toHaveCount(count);
			const standingsBox = (await standings.boundingBox())!;
			const galleryBox = (await gallery.boundingBox())!;
			expect(galleryBox.x).toBeGreaterThanOrEqual(standingsBox.x + standingsBox.width);
			const number = gallery.locator('.letter');
			await expect(number).toHaveText('1');
			await expect(number).toHaveText('2', { timeout: 10_000 });
			await page.mouse.move(400, 400);
			await gallery.getByRole('button', { name: 'Pause', exact: true }).click();
			await page.screenshot({ path: info.outputPath('gallery.png') });
			await page.evaluate(async () => {
				if (document.fullscreenElement) await document.exitFullscreen();
			});
			// The fixed stage only scales: every window keeps the gallery beside the standings.
			await expectStageReadable(page);
			await expectStageInvariant(page, ['.standings ol', '.gallery', '.gallery canvas']);
			await game.pages[0].getByRole('button', { name: 'Play again', exact: true }).click();
			await expect(game.pages[0].getByLabel('Writing time (seconds)')).toHaveValue('90');
			const continued = game.pages[0].waitForResponse((r) => r.url().endsWith('/continue'));
			await game.pages[0].getByRole('button', { name: 'Prepare next game', exact: true }).click();
			expect((await continued).ok()).toBeTruthy();
			await expect(
				game.pages[0].getByRole('button', { name: 'Start game', exact: true })
			).toBeEnabled();
		} finally {
			await Promise.all(game.contexts.map((c) => c.close()));
		}
	});
}

test('missing drawings retain work and award the lone artist 1000 points', async ({
	browser,
	page
}) => {
	test.setTimeout(90_000);
	const game = await room(browser, page, 3);
	try {
		await finishPhase(game.pages[0]);
		for (const phone of game.pages)
			await expect(phone.getByRole('navigation', { name: 'Your drawings' })).toBeVisible();
		const phone = game.pages[0];
		// Save both assignments but deliberately never mark this player done.
		await draw(phone);
		await phone
			.getByRole('navigation', { name: 'Your drawings' })
			.getByRole('button')
			.nth(1)
			.click();
		await draw(phone);
		await finishPhase(phone);
		let introduced = false;
		for (let topic = 0; topic < 3; topic++) {
			await expect(page.getByText(`Topic ${topic + 1} of 3`, { exact: true })).toBeVisible();
			// The artist's own topic has no drawings, so it goes straight to the results.
			if (await stageOf(page, 'results').count()) {
				await expect(page.getByText('No drawings', { exact: true })).toBeVisible();
			} else if (!introduced) {
				introduced = true;
				// Pausing holds the introduction on the TV, also while a phone reloads.
				for (const phase of ['showcase', 'criterion_reveal']) {
					await expect(stageOf(page, phase)).toBeVisible();
					await organizer(phone, 'Pause');
					await phone.reload();
					await expect(phone.getByRole('heading', { name: 'Look at the TV' })).toBeVisible();
					await expect(stageOf(page, phase)).toBeVisible();
					await expect(page.getByText('Paused', { exact: true })).toBeVisible();
					await expect(phone.locator('button.drawing-choice')).toHaveCount(0);
					await expect(page.locator('.secret')).toHaveCount(phase === 'showcase' ? 1 : 0);
					await organizer(phone, 'Resume');
					await finishPhase(phone);
				}
			}
			await skipToResults(page, phone);
			await finishPhase(phone);
		}
		expect(introduced).toBe(true);
		await expect(phone.getByRole('img', { name: '2,000 points', exact: true })).toBeVisible();
	} finally {
		await Promise.all(game.contexts.map((c) => c.close()));
	}
});

test('the writing clock looks the same in every window and respects reduced motion', async ({
	browser,
	page
}) => {
	const game = await room(browser, page, 3);
	try {
		const clock = page.locator('.countdown');
		await expect(clock).toBeVisible();
		await expect(game.pages[0].locator('.countdown')).toHaveCount(0);
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.countdown', 'h1', '.tray', '.faces li']);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect(clock.locator('.left')).toHaveCSS('transition-property', 'none');
		await finishPhase(game.pages[0]);
		// The drawing phase keeps the same prominent clock, with drawing pacing beside it.
		await expect(clock).toBeVisible();
		await expect(page.getByText('Drawing 1 of 2', { exact: true })).toBeVisible();
	} finally {
		await Promise.all(game.contexts.map((context) => context.close()));
	}
});
