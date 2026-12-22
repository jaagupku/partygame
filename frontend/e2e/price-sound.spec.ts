import { expect, test, type Page } from '@playwright/test';
import { expectStageInvariant, expectStageReadable, loadedModule } from './stage';

test.use({ actionTimeout: 10_000 });

type AudioProbe = { starts: { loop: boolean; duration: number }[]; contexts: AudioContext[] };
async function instrument(page: Page, locale = 'en') {
	await page.addInitScript((language) => {
		localStorage.setItem('partygame-locale', JSON.stringify(language));
		localStorage.setItem('partyGameColorMode', 'dark');
		const probe: AudioProbe = { starts: [], contexts: [] };
		Object.assign(window, { priceAudio: probe });
		const Native = window.AudioContext;
		window.AudioContext = class extends Native {
			constructor() {
				super();
				probe.contexts.push(this);
			}
			createBufferSource() {
				const source = super.createBufferSource();
				const start = source.start.bind(source);
				source.start = (...args: Parameters<typeof source.start>) => {
					probe.starts.push({ loop: source.loop, duration: source.buffer?.duration ?? 0 });
					start(...args);
				};
				return source;
			}
		};
	}, locale);
}
const audio = (page: Page) =>
	page.evaluate(() => {
		const p = (window as unknown as { priceAudio: AudioProbe }).priceAudio;
		return { starts: p.starts, states: p.contexts.map((c) => c.state) };
	});
async function changeMode(page: Page, mode: string) {
	const theme = await loadedModule(page, '/src/lib/theme.ts');
	await page.evaluate(
		async ([path, mode]) => (await import(/* @vite-ignore */ path)).appColorMode.set(mode),
		[theme, mode]
	);
}

const keypad = (phone: Page) => phone.getByLabel(/^(Your answer|Sinu vastus)$/);
async function lockIn(phone: Page, value: string) {
	await keypad(phone).fill(value);
	await phone.getByRole('button', { name: /^(Lock in|Kinnita)$/ }).click();
}
const revealed = (display: Page) =>
	expect(display.getByText('Answer reveal', { exact: true })).toBeVisible();
/** The host taps Next until the finale reaches a stage. */
async function advanceTo(display: Page, host: Page, stage: string) {
	const current = () => display.locator('[data-finale]').getAttribute('data-finale');
	for (let now = await current(); now !== stage; now = await current()) {
		await host.getByRole('button', { name: 'Next', exact: true }).click();
		await expect.poll(current).not.toBe(now);
	}
}

for (const language of ['en', 'et']) {
	test(`setup in ${language} is silent, follows the theme and fits a phone`, async ({
		page
	}, info) => {
		await instrument(page, language);
		await page.goto('/create?game=price_guessing');
		await expect(page.locator('.setup-page select')).not.toHaveCount(0);
		const ink = () => page.locator('h1').evaluate((node) => getComputedStyle(node).color);
		const dark = await ink();
		await changeMode(page, 'light');
		await expect.poll(ink).not.toBe(dark);
		expect((await audio(page)).starts).toHaveLength(0);
		await page.setViewportSize({ width: 360, height: 740 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
		await page.screenshot({ path: info.outputPath('setup-phone.png'), fullPage: true });
	});
}

test('bundled audio plays from Create through the finale; personal sounds default on', async ({
	browser,
	page
}, info) => {
	await instrument(page);
	await page.goto('/create?game=price_guessing');
	await page.getByLabel('Question mode').selectOption('guess');
	await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('5');
	await page.getByLabel('Progression').selectOption('true');
	const creation = page.waitForResponse((r) => r.url().endsWith('/lobby/create'));
	await page.getByRole('button', { name: 'Create lobby', exact: true }).click();
	const lobby = await (await creation).json();
	await expect(page.locator('.lobby .game')).toHaveText('Price Guessing');
	await expect.poll(async () => (await audio(page)).starts.filter((s) => s.loop).length).toBe(1);
	expect((await audio(page)).starts.find((s) => s.loop)?.duration).toBe(40);
	await expect(page.locator('[data-presentation-audio]')).toBeVisible();
	await page.getByText('Sound', { exact: true }).click();
	await expect(page.getByLabel('Music', { exact: true })).toBeChecked();
	await expect(page.getByLabel('Sound effects', { exact: true })).toBeChecked();
	await page.getByLabel('Music', { exact: true }).uncheck();
	await page.getByLabel('Music', { exact: true }).check();
	await expect.poll(async () => (await audio(page)).starts.filter((s) => s.loop).length).toBe(2);
	await page.getByText('Sound', { exact: true }).click();
	await page.screenshot({ path: info.outputPath('lobby.png') });

	const host = await page.context().newPage();
	await host.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	const phoneContext = await browser.newContext({
		baseURL: new URL(page.url()).origin,
		viewport: { width: 360, height: 740 }
	});
	const phone = await phoneContext.newPage();
	await instrument(phone, 'et');
	try {
		for (const [device, name] of [
			[host, 'Host'],
			[phone, 'Ostleja']
		] as const) {
			const response = await device.request.post('/api/v1/lobby/join', {
				data: { join_code: lobby.join_code, player_name: name }
			});
			const { player } = await response.json();
			await device.goto('/api/health');
			await device.evaluate((p) => localStorage.setItem('playerData', JSON.stringify(p)), player);
			await device.goto(`/play/${lobby.join_code}`);
		}
		await expect(phone.locator('[data-presentation-audio]')).toBeVisible();
		await expect(page.locator('.room li')).toHaveCount(2);
		await page.screenshot({ path: info.outputPath('lobby-roster.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, [
			'.join h1',
			'.code',
			'.scan img',
			'.room li',
			'[data-presentation-audio]'
		]);
		await host.getByRole('button', { name: 'Start game', exact: true }).click();
		for (const device of [page, host, phone])
			await expect(device.locator('[data-presentation-audio]')).toHaveCount(0);
		await expect(keypad(phone)).toBeVisible();
		await keypad(phone).fill('2,50');
		expect((await audio(phone)).starts).toHaveLength(0);
		await lockIn(phone, '2,50');
		await revealed(page);
		await expect
			.poll(async () => (await audio(page)).starts.some((s) => Math.abs(s.duration - 0.65) < 0.01))
			.toBe(true);
		await expect.poll(async () => (await audio(phone)).starts.length).toBe(1);
		expect((await audio(phone)).starts[0].loop).toBe(false);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.screenshot({ path: info.outputPath('checkout.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.pill', '.card img', '.side h1', '.tag', '.tray li']);
		await phone.screenshot({ path: info.outputPath('checkout-phone.png'), fullPage: true });
		for (let question = 1; question < 5; question++) {
			await host.getByRole('button', { name: 'Next question', exact: true }).click();
			await lockIn(phone, '3,00');
			await revealed(page);
		}
		await host.getByRole('button', { name: /^Final results/ }).click();
		await host.getByRole('button', { name: 'Show the winner', exact: true }).click();
		const autoplay = host.getByRole('button', { name: 'Autoplay', exact: true });
		if ((await autoplay.getAttribute('aria-pressed')) === 'true') await autoplay.click();
		await expect(autoplay).toHaveAttribute('aria-pressed', 'false');
		await advanceTo(page, host, 'first_place');
		await expect(page.locator('.step[data-place="1"] h2')).toBeVisible();
		await expect
			.poll(async () => (await audio(page)).starts.some((s) => s.duration === 2.8))
			.toBe(true);
		await page.screenshot({ path: info.outputPath('winner.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.step', '.step[data-place="1"] h2']);
		await phone.screenshot({ path: info.outputPath('final-receipt-phone.png'), fullPage: true });
		await advanceTo(page, host, 'scoreboard');
		await expect(page.locator('.standings li')).toHaveCount(1);
		await page.screenshot({ path: info.outputPath('standings.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['h1', '.standings ol', '.standings li']);
		// Decode every authored cue in a real browser, checking data and exact durations.
		const decoded = await page.evaluate(async () => {
			const context = new AudioContext();
			const names = ['bag', 'tick', 'register', 'scan', 'receipt', 'chime', 'confirm', 'victory'];
			const results = [];
			for (const name of names) {
				const response = await fetch(`/presentation/price/audio/${name}.wav`);
				const buffer = await context.decodeAudioData(await response.arrayBuffer());
				const data = buffer.getChannelData(0);
				results.push({
					name,
					duration: buffer.duration,
					peak: data.reduce((max, x) => Math.max(max, Math.abs(x)), 0)
				});
			}
			await context.close();
			return results;
		});
		expect(decoded).toHaveLength(8);
		for (const asset of decoded) {
			expect(asset.peak).toBeGreaterThan(0.05);
			expect(asset.peak).toBeLessThan(0.95);
		}
		await info.attach('decoded-audio.json', {
			body: JSON.stringify(decoded, null, 2),
			contentType: 'application/json'
		});
		await page.evaluate(() => {
			const link = document.createElement('a');
			link.href = '/';
			document.body.append(link);
			link.click();
		});
		await expect(page).toHaveURL(/\/$/);
		await expect
			.poll(async () => (await audio(page)).states.every((s) => s === 'closed'))
			.toBe(true);
	} finally {
		await host.close();
		await phoneContext.close();
	}
});
