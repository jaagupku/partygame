import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

type Mode = 'guess' | 'compare' | 'mixed';
const imageSelector = 'img[src^="/api/v1/media/"]';

async function join(context: BrowserContext, code: string, name: string) {
	const response = await context.request.post('/api/v1/lobby/join', {
		data: { join_code: code, player_name: name }
	});
	expect(response.ok()).toBeTruthy();
	const { player } = await response.json();
	const page = await context.newPage();
	await page.goto('/api/health');
	await page.evaluate((value) => localStorage.setItem('playerData', JSON.stringify(value)), player);
	return page;
}

async function start(
	browser: Browser,
	page: Page,
	mode: Mode,
	hosted: boolean,
	locale = 'en',
	seconds = '60',
	viewport = { width: 390, height: 844 },
	revealSeconds = '4',
	extraNames: string[] = [],
	dropStartup = false
) {
	if (dropStartup) await dropStartupUpdates(page.context());
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await page.goto('/create?game=price_guessing');
	await page.getByLabel('Question mode').selectOption(mode);
	await page.getByLabel('Questions').selectOption('5');
	await page.getByLabel('Answer time').selectOption(seconds);
	await page.getByLabel('Progression').selectOption(String(hosted));
	if (!hosted) await page.getByLabel('Correct price reveal time').selectOption(revealSeconds);
	const creation = page.waitForResponse((r) => r.url().endsWith('/api/v1/lobby/create'));
	await page.getByRole('button', { name: 'Create lobby', exact: true }).click();
	const lobby = await (await creation).json();
	const contexts: BrowserContext[] = [];
	let host: Page | undefined;
	if (hosted) {
		host = await join(page.context(), lobby.join_code, 'Test host');
		await host.goto(`/play/${lobby.join_code}`);
	}
	const context = await browser.newContext({
		baseURL: new URL(page.url()).origin,
		viewport,
		isMobile: true,
		hasTouch: true
	});
	contexts.push(context);
	if (dropStartup) await dropStartupUpdates(context);
	await context.addInitScript(
		(value) => localStorage.setItem('partygame-locale', JSON.stringify(value)),
		locale
	);
	const phone = await join(context, lobby.join_code, 'Test player');
	const frames: Record<string, unknown>[] = [];
	phone.on('websocket', (socket) =>
		socket.on('framereceived', (frame) => {
			try {
				frames.push(JSON.parse(String(frame.payload)));
			} catch {
				/* heartbeat */
			}
		})
	);
	await phone.goto(`/play/${lobby.join_code}`);
	const extraPhones: Page[] = [];
	for (const name of extraNames) {
		const extraContext = await browser.newContext({
			baseURL: new URL(page.url()).origin,
			viewport
		});
		contexts.push(extraContext);
		await extraContext.addInitScript(() =>
			localStorage.setItem('partygame-locale', JSON.stringify('en'))
		);
		const extra = await join(extraContext, lobby.join_code, name);
		await extra.goto(`/play/${lobby.join_code}`);
		extraPhones.push(extra);
	}
	await (host ?? phone).getByRole('button', { name: 'Start game', exact: true }).click();
	await expectQuestion(phone, 20_000);
	return { phone, host, contexts, frames, extraPhones };
}

/** The phone's number field, in either language. */
const keypad = (phone: Page) => phone.getByLabel(/^(Your answer|Sinu vastus)$/);
const compareOptions = (phone: Page) => phone.locator('.panel button[aria-pressed]:has(img)');

/** The question is on the phone and can be answered. */
async function expectQuestion(phone: Page, timeout = 10_000) {
	await expect(keypad(phone).or(compareOptions(phone)).first()).toBeEnabled({ timeout });
}

async function answer(phone: Page, locale = 'en') {
	await expectQuestion(phone);
	const input = keypad(phone);
	if (await input.count()) {
		await input.fill('2,50');
		await phone
			.getByRole('button', { name: locale === 'en' ? 'Lock in' : 'Kinnita', exact: true })
			.click();
	} else {
		await compareOptions(phone).first().focus();
		await phone.keyboard.press('Enter');
	}
}

for (const viewport of [
	{ width: 360, height: 640 },
	{ width: 390, height: 844 }
]) {
	test(`mobile comparison fits without scrolling at ${viewport.width}x${viewport.height}`, async ({
		browser,
		page
	}, testInfo) => {
		const { phone, contexts } = await start(browser, page, 'compare', true, 'en', '60', viewport);
		try {
			const options = compareOptions(phone);
			await expect(options).toHaveCount(2);
			if (viewport.width === 390) {
				// Stress the rendered cards with wrapping titles.
				await options.evaluateAll((buttons) => {
					for (const button of buttons)
						button.querySelector('b')!.textContent =
							'Extra long product title with additional model details and package information';
				});
			}
			// Both products are on the first screen, clear of the reaction button, without scrolling.
			const corner = (await phone.locator('.reaction-buttons').boundingBox())!;
			for (const option of await options.all()) {
				const card = (await option.boundingBox())!;
				expect(card.y).toBeGreaterThanOrEqual(0);
				expect(card.y + card.height).toBeLessThanOrEqual(viewport.height);
				expect(card.y + card.height <= corner.y || card.x + card.width <= corner.x).toBe(true);
			}
			expect(
				await phone.evaluate(() => [
					document.documentElement.scrollWidth,
					document.documentElement.scrollHeight
				])
			).toEqual([viewport.width, viewport.height]);
			await phone.screenshot({ path: testInfo.outputPath('mobile-comparison.png') });
			const card = (await options.last().boundingBox())!;
			await phone.touchscreen.tap(card.x + card.width / 2, card.y + card.height - 8);
			await expect(phone.locator('[data-screen="result"]')).toBeVisible();
			await expect(page.locator('[data-product]').last().locator('.voters .face')).toHaveCount(1);
		} finally {
			for (const context of contexts) await context.close();
		}
	});
}

for (const mode of ['guess', 'compare', 'mixed'] as const) {
	for (const hosted of [false, true]) {
		test(`${mode}, ${hosted ? 'host-paced' : 'automatic'}: private question, keyboard answer, reveal, reconnect`, async ({
			browser,
			page
		}, testInfo) => {
			const { phone, host, contexts, frames } = await start(browser, page, mode, hosted);
			try {
				await phone.reload();
				await expectQuestion(phone);
				expect(JSON.stringify(frames)).not.toContain('source_url');
				expect(JSON.stringify(frames)).not.toContain('price_minor');
				const images = page.locator('.game-stage').locator(imageSelector);
				const titles = await images.evaluateAll((nodes) =>
					nodes.map((node) => node.getAttribute('alt')!)
				);
				expect(titles.length).toBeGreaterThan(0);
				// The phone names the same products in the same order; only comparisons repeat pictures.
				if (titles.length === 1)
					await expect(phone.locator('.panel .product')).toHaveText(titles[0]);
				else await expect(compareOptions(phone).locator('b')).toHaveText(titles);
				const boxes = await images.evaluateAll((nodes) => {
					const scale = 1920 / document.querySelector('.game-stage')!.getBoundingClientRect().width;
					return nodes.map((node) => {
						const r = node.getBoundingClientRect();
						return {
							y: r.y * scale,
							width: r.width * scale,
							height: r.height * scale,
							loaded: (node as HTMLImageElement).naturalWidth > 0
						};
					});
				});
				for (const box of boxes) {
					expect(box.loaded).toBeTruthy();
					expect(box.height).toBeGreaterThan(350);
				}
				if (boxes.length === 2) {
					expect(Math.abs(boxes[0].width - boxes[1].width)).toBeLessThan(1);
					expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(1);
				}
				await page.screenshot({ path: testInfo.outputPath('display.png') });
				await phone.screenshot({ path: testInfo.outputPath('phone.png'), fullPage: true });
				if (mode === 'guess') {
					await keypad(phone).fill('1.001');
					await expect(phone.getByRole('button', { name: 'Lock in', exact: true })).toBeDisabled();
				}
				await answer(phone);
				await expect(phone.locator('[data-screen="result"]')).toBeVisible();
				await expect(page.getByText('Answer reveal', { exact: true })).toBeVisible();
				if (titles.length === 2) {
					// The tiles stay where they were; the winner is marked and faces join their choice.
					const tiles = page.locator('[data-product]');
					await expect(tiles).toHaveCount(2);
					await expect(page.locator('[data-product][data-correct="true"]')).toHaveCount(1);
					await expect(tiles.first().locator('.voters .face')).toHaveCount(1);
					expect(
						await images.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('alt')))
					).toEqual(titles);
				} else await expect(page.locator('[data-answer]').first()).toBeVisible();
				await expect(page.locator('.tray [data-player-id]')).toHaveCount(1);
				await page.screenshot({ path: testInfo.outputPath('reveal.png') });
				await phone.reload();
				await expect(phone.locator('[data-screen="result"]')).toBeVisible();
				expect(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
					false
				);
				if (host) {
					await expect(host.getByRole('button', { name: 'Points', exact: true })).toHaveCount(0);
					await expect(host.getByRole('button', { name: 'Restart', exact: true })).toBeDisabled();
					await host.getByRole('button', { name: /^Next question/ }).click();
					await expect(phone.locator('[data-screen="result"]')).toHaveCount(0);
				}
			} finally {
				for (const context of contexts) await context.close();
			}
		});
	}
}

test('Estonian phone instructions and reveal', async ({ browser, page }) => {
	const { phone, contexts } = await start(browser, page, 'mixed', true, 'et');
	try {
		await answer(phone, 'et');
		await expect(phone.locator('[data-screen="result"]')).toContainText(/Seekord mitte|\+/);
	} finally {
		for (const context of contexts) await context.close();
	}
});

test('empty content and request failures keep launch disabled and allow retry', async ({
	page
}) => {
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	let attempts = 0;
	await page.route('**/api/v1/game-types/price_guessing/availability', async (route) => {
		attempts++;
		if (attempts === 1) await route.fulfill({ status: 503, body: '{}' });
		else await route.fulfill({ json: { ranges: [], combinations: [] } });
	});
	await page.goto('/create?game=price_guessing');
	await page.getByRole('button', { name: 'Try again', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Create lobby', exact: true })).toBeDisabled();
	expect(attempts).toBe(2);
});

test('automatic mixed game reaches finale, including a missing timed-out answer', async ({
	browser,
	page
}, testInfo) => {
	const { phone, contexts, frames } = await start(browser, page, 'mixed', false, 'en', '15');
	try {
		for (let question = 0; question < 5; question++) {
			await expectQuestion(phone, 20_000);
			if (question < 4) await answer(phone);
			await expect(phone.locator('[data-screen="result"]')).toBeVisible({
				timeout: 20_000
			});
			if (question === 4)
				await expect(phone.getByRole('heading', { name: 'Not this time' })).toBeVisible();
			if (question < 4) {
				await expect(phone.locator('[data-screen="result"]')).toHaveCount(0, {
					timeout: 20_000
				});
			}
		}
		await expect.poll(() => JSON.stringify(frames).includes('"revealed":true')).toBe(true);
		await page.screenshot({ path: testInfo.outputPath('finale.png') });
	} finally {
		for (const context of contexts) await context.close();
	}
});

test('automatic price reveal Ready toggles and survives a reload', async ({ browser, page }) => {
	const { phone, contexts } = await start(
		browser,
		page,
		'guess',
		false,
		'en',
		'15',
		{ width: 390, height: 844 },
		'10'
	);
	try {
		await answer(phone);
		await expect(phone.locator('[data-screen="result"]')).toBeVisible({
			timeout: 20_000
		});
		const ready = phone.getByRole('button', { name: 'Ready', exact: true });
		await ready.click();
		await expect(phone.getByRole('button', { name: 'Not ready', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await phone.reload();
		await expect(phone.getByRole('button', { name: 'Not ready', exact: true })).toBeVisible();
		await phone.getByRole('button', { name: 'Not ready', exact: true }).click();
		await expect(phone.getByRole('button', { name: 'Ready', exact: true })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
		await expect(phone.locator('[data-screen="result"]')).toHaveCount(0, {
			timeout: 20_000
		});
	} finally {
		for (const context of contexts) await context.close();
	}
});

test('correct price leads a closest-first reveal', async ({ browser, page }, info) => {
	const { phone, extraPhones, contexts } = await start(
		browser,
		page,
		'guess',
		true,
		'en',
		'60',
		{ width: 390, height: 844 },
		'4',
		['Middle', 'Closest']
	);
	try {
		for (const [index, device] of [phone, ...extraPhones].entries()) {
			await keypad(device).fill(String(index * 0.5));
			await device.getByRole('button', { name: 'Lock in', exact: true }).click();
		}
		const answer = page.locator('[data-answer]').first();
		await expect(answer).toBeVisible();
		await expect(answer).toHaveCSS('font-size', /^(1[0-9]{2})px$/);
		// The points stay hidden until the price has counted up.
		const list = page.locator('.tray ul');
		const seen = () => list.evaluate((el) => Number(getComputedStyle(el).opacity));
		const counting = page.locator('[data-answer] [aria-hidden="true"]');
		if (await counting.count()) {
			expect(await seen()).toBe(0);
			await expect(phone.getByRole('heading', { name: 'Look at the TV' })).toBeVisible();
		}
		await expect.poll(seen).toBe(1);
		await expect(counting).toHaveCount(0);
		await expect(phone.getByRole('heading', { name: 'Look at the TV' })).toHaveCount(0);
		const rows = page.locator('.tray [data-player-id]');
		const names = () => rows.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')));
		expect(await names()).toEqual(['Closest', 'Middle', 'Test player']);
		await page.screenshot({ path: info.outputPath('price-reveal.png') });
		// A reload shows the finished reveal at once, in the same order.
		await page.reload();
		await expect(rows).toHaveCount(3);
		expect(await names()).toEqual(['Closest', 'Middle', 'Test player']);
		await expect(answer).toHaveText(/^€[\d,.]+$/);
		await phone.reload();
		await expect(phone.locator('[data-screen="result"]')).toBeVisible();
	} finally {
		for (const context of contexts) await context.close();
	}
});

for (const mode of ['guess', 'compare', 'mixed'] as const) {
	test(`${mode}: phones get ready before the next answer timer opens`, async ({
		browser,
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		const { phone, host, contexts, frames } = await start(browser, page, mode, true);
		try {
			await answer(phone);
			await expect(page.getByText('Answer reveal', { exact: true })).toBeVisible();
			// Record even the short-lived phase without relying on polling during its 600 ms window.
			await phone.evaluate(() => {
				const screens: string[] = [];
				Object.assign(window, { phoneScreens: screens });
				new MutationObserver(() => {
					const screen = document.querySelector<HTMLElement>('.panel')?.dataset.screen;
					if (screen && screens.at(-1) !== screen) screens.push(screen);
				}).observe(document.body, { subtree: true, childList: true, attributes: true });
			});
			const nextQuestion = host!.getByRole('button', { name: 'Next question', exact: true });
			if (mode === 'compare') {
				await nextQuestion.evaluate((button) => {
					(button as HTMLButtonElement).click();
					(button as HTMLButtonElement).click();
				});
			} else await nextQuestion.click();
			await expectQuestion(phone);
			const steps = frames
				.map(
					(frame) =>
						(frame.active_step ??
							(frame.changes as Record<string, unknown> | undefined)?.active_step) as
							RuntimeStepState | undefined
				)
				.filter((step): step is RuntimeStepState => !!step);
			const transition = steps.find((step) => step.price_transition)!;
			expect(transition.price_transition!.duration_ms).toBe(600);
			expect(transition.input_enabled).toBe(false);
			expect(transition.timer.ends_at).toBeNull();
			const opened = steps.find((step) => step.id === transition.id && step.input_enabled)!;
			expect(opened.timer.ends_at! - opened.timer.started_at!).toBeCloseTo(60, 3);
			expect(
				await phone.evaluate(() => (window as unknown as { phoneScreens: string[] }).phoneScreens)
			).toEqual(['soon', 'input']);
			// A double tap on the host's phone moves on by one question only.
			await expect(page.getByText('Question 2 of 5', { exact: true })).toBeVisible();
			await phone.reload();
			await expectQuestion(phone);
			expect(errors).toEqual([]);
		} finally {
			for (const context of contexts) await context.close();
		}
	});
}

// Lose both notification and initial full-state deliveries, including the first
// recovery response. Every socket must recover without navigating or reconnecting.
async function dropStartupUpdates(context: BrowserContext) {
	await context.routeWebSocket('**/api/v1/game/**', (socket) => {
		const server = socket.connectToServer();
		let missed = 0;
		server.onMessage((message) => {
			const event = JSON.parse(String(message));
			if (event.type_ === 'start_game') return;
			if (event.type_ === 'runtime_snapshot' && event.lobby.state === 'running' && missed++ < 3)
				return;
			socket.send(message);
		});
	});
}

for (const hosted of [true, false]) {
	test(`start recovers missed updates without reload (${hosted ? 'hosted' : 'automatic'})`, async ({
		browser,
		page
	}) => {
		const { phone, host, contexts } = await start(
			browser,
			page,
			'guess',
			hosted,
			'en',
			'60',
			{ width: 390, height: 844 },
			'4',
			[],
			true
		);
		try {
			await expect(page.locator('.game-stage').locator(imageSelector)).toHaveCount(1, {
				timeout: 20_000
			});
			await expect(keypad(phone)).toBeEnabled();
			if (host)
				await expect(host.getByRole('button', { name: 'Start game', exact: true })).toHaveCount(0);
			await answer(phone);
			await expect(phone.locator('[data-screen="result"]')).toBeVisible();
		} finally {
			for (const context of contexts) await context.close();
		}
	});
}
