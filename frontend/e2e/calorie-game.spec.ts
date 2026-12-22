import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expectStageReadable } from './stage';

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
	revealSeconds = '4'
) {
	await page.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	await page.goto('/create?game=calorie_guessing');
	await page.getByLabel('Question mode').selectOption(mode);
	await page.getByLabel('Questions').selectOption('5');
	await page.getByLabel('Answer time').selectOption(seconds);
	await page.getByLabel('Progression').selectOption(String(hosted));
	if (!hosted) await page.getByLabel('Correct calorie reveal time').selectOption(revealSeconds);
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
	await (host ?? phone).getByRole('button', { name: 'Start game', exact: true }).click();
	await expectQuestion(phone, 20_000);
	return { phone, host, contexts, frames };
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
		await input.fill('250');
		await phone
			.getByRole('button', { name: locale === 'en' ? 'Lock in' : 'Kinnita', exact: true })
			.click();
	} else {
		await compareOptions(phone).first().focus();
		await phone.keyboard.press('Enter');
	}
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
				expect(JSON.stringify(frames)).not.toContain('"kcal":');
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
				await expect(page.getByText(/per 100 (g|ml)/).first()).toBeVisible();
				await expectStageReadable(page);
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
	await page.route('**/api/v1/game-types/calorie_guessing/availability', async (route) => {
		attempts++;
		if (attempts === 1) await route.fulfill({ status: 503, body: '{}' });
		else await route.fulfill({ json: { ranges: [], combinations: [] } });
	});
	await page.goto('/create?game=calorie_guessing');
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
		await phone.getByRole('button', { name: 'Play again', exact: true }).click();
		await expect(phone.getByRole('combobox', { name: 'Questions', exact: true })).toHaveValue('5');
		const continued = phone.waitForResponse((r) => r.url().endsWith('/continue'));
		await phone.getByRole('button', { name: 'Prepare next game', exact: true }).click();
		expect((await continued).ok()).toBeTruthy();
		await phone.reload();
		await phone.getByRole('button', { name: 'Start game', exact: true }).click();
		await expectQuestion(phone, 20_000);
		await answer(phone);
		await expect(phone.locator('[data-screen="result"]')).toBeVisible();
	} finally {
		for (const context of contexts) await context.close();
	}
});

test('automatic calorie reveal Ready toggles and survives a reload', async ({ browser, page }) => {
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
