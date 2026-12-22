import { expect, test, type Page } from '@playwright/test';
import { expectStageInvariant, expectStageReadable, loadedModule } from './stage';

test.use({ actionTimeout: 10_000 });

type AudioProbe = {
	starts: { loop: boolean; duration: number }[];
	contexts: AudioContext[];
	gains: GainNode[];
};
async function instrument(page: Page, locale = 'en') {
	await page.addInitScript((language) => {
		localStorage.setItem('partygame-locale', JSON.stringify(language));
		localStorage.setItem('partyGameColorMode', 'dark');
		const probe: AudioProbe = { starts: [], contexts: [], gains: [] };
		Object.assign(window, { calorieAudio: probe });
		const Native = window.AudioContext;
		window.AudioContext = class extends Native {
			constructor() {
				super();
				probe.contexts.push(this);
			}
			createGain() {
				const gain = super.createGain();
				probe.gains.push(gain);
				return gain;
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
		const p = (window as unknown as { calorieAudio: AudioProbe }).calorieAudio;
		return {
			starts: p.starts,
			states: p.contexts.map((c) => c.state),
			gains: p.gains.map((g) => g.gain.value)
		};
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
		await page.goto('/create?game=calorie_guessing');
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

test('bundled audio plays from Create through the finale and follows the lobby to other games', async ({
	browser,
	page
}, info) => {
	await instrument(page);
	await page.goto('/create?game=calorie_guessing');
	await page.getByLabel('Question mode').selectOption('guess');
	await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('5');
	await page.getByLabel('Progression').selectOption('true');
	const creation = page.waitForResponse((r) => r.url().endsWith('/lobby/create'));
	await page.getByRole('button', { name: 'Create lobby', exact: true }).click();
	const lobby = await (await creation).json();
	await expect(page.locator('.lobby .game')).toHaveText('Calorie Guessing');
	await expect.poll(async () => (await audio(page)).starts.filter((s) => s.loop).length).toBe(1);
	expect((await audio(page)).starts.find((s) => s.loop)?.duration).toBe(32);
	await expect(page.locator('[data-presentation-audio]')).toBeVisible();
	await page.getByText('Sound', { exact: true }).click();
	await expect(page.getByLabel('Music', { exact: true })).toBeChecked();
	await expect(page.getByLabel('Sound effects', { exact: true })).toBeChecked();
	await page.getByLabel('Music volume', { exact: true }).fill('40');
	await expect
		.poll(async () => (await audio(page)).gains.some((g) => Math.abs(g - 0.4) < 0.01))
		.toBe(true);
	await page.getByLabel('Effects volume', { exact: true }).fill('55');
	expect(
		await page.evaluate(() =>
			JSON.parse(localStorage.getItem('partygame-presentation-audio-v1:host-display')!)
		)
	).toMatchObject({ musicVolume: 0.4, effectsVolume: 0.55 });
	await page.getByLabel('Music', { exact: true }).uncheck();
	await page.getByLabel('Music', { exact: true }).check();
	await expect.poll(async () => (await audio(page)).starts.filter((s) => s.loop).length).toBe(2);
	await page.getByText('Sound', { exact: true }).click();
	await page.screenshot({ path: info.outputPath('lobby.png') });
	await page.evaluate(() => document.exitFullscreen());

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
			[phone, 'Stuudio väga pika nimega mängija']
		] as const) {
			const response = await device.request.post('/api/v1/lobby/join', {
				data: { join_code: lobby.join_code, player_name: name }
			});
			expect(response.ok(), await response.text()).toBeTruthy();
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
		await page.setViewportSize({ width: 1280, height: 720 });
		await page.screenshot({ path: info.outputPath('round-1280.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.countdown', '.card img', '.side h1', '.tag', '.tray']);
		await phone.screenshot({ path: info.outputPath('round-phone.png'), fullPage: true });
		await keypad(phone).fill('250');
		expect((await audio(phone)).starts).toHaveLength(0);
		await lockIn(phone, '250');
		await revealed(page);
		await expect
			.poll(async () => (await audio(page)).starts.some((s) => Math.abs(s.duration - 0.72) < 0.01))
			.toBe(true);
		await expect.poll(async () => (await audio(phone)).starts.length).toBe(1);
		expect((await audio(phone)).starts[0].loop).toBe(false);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.screenshot({ path: info.outputPath('reveal.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.pill', '.card img', '.tag', '.tray li']);
		await page.setViewportSize({ width: 2007, height: 1256 });
		await phone.screenshot({ path: info.outputPath('reveal-phone.png'), fullPage: true });
		await phone.reload();
		await expect(phone.locator('[data-screen="result"]')).toBeVisible();
		expect((await audio(phone)).starts).toHaveLength(0);
		for (let question = 1; question < 5; question++) {
			// A picture that cannot load is named on the TV and never blocks the answer.
			if (question === 1) await page.route('**/api/v1/media/**', (route) => route.abort());
			await host.getByRole('button', { name: 'Next question', exact: true }).click();
			await lockIn(phone, '300');
			await revealed(page);
			if (question === 1) {
				await expect(page.getByText('Product image unavailable', { exact: true })).toBeVisible();
				await page.unroute('**/api/v1/media/**');
			}
		}
		await host.getByRole('button', { name: /^Final results/ }).click();
		await host.getByRole('button', { name: 'Show the winner', exact: true }).click();
		const autoplay = host.getByRole('button', { name: 'Autoplay', exact: true });
		if ((await autoplay.getAttribute('aria-pressed')) === 'true') await autoplay.click();
		await expect(autoplay).toHaveAttribute('aria-pressed', 'false');
		await advanceTo(page, host, 'first_place');
		await expect(page.locator('.step[data-place="1"] h2')).toBeVisible();
		await expect
			.poll(async () => (await audio(page)).starts.some((s) => s.duration === 2.6))
			.toBe(true);
		await page.screenshot({ path: info.outputPath('winner.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['.step', '.step[data-place="1"] h2']);
		await expect(phone.getByRole('heading', { name: 'Sina võitsid!', exact: true })).toBeVisible();
		await phone.screenshot({ path: info.outputPath('completion-phone.png'), fullPage: true });
		await advanceTo(page, host, 'scoreboard');
		await expect(page.locator('.standings li')).toHaveCount(1);
		await page.screenshot({ path: info.outputPath('standings.png') });
		await expectStageReadable(page);
		await expectStageInvariant(page, ['h1', '.standings ol', '.standings li']);
		// Decode every authored cue in a real browser, checking data and exact durations.
		const decoded = await page.evaluate(async () => {
			const context = new AudioContext();
			const names = [
				'whistle',
				'interval',
				'stop',
				'reveal',
				'milestone',
				'stage',
				'confirm',
				'complete'
			];
			const results = [];
			for (const name of names) {
				const response = await fetch(`/presentation/calorie/audio/${name}.wav`);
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

		// Same-lobby switches bring the next game's sounds to every device.
		await host.getByRole('button', { name: 'Choose another game', exact: true }).click();
		await host
			.getByRole('combobox', { name: 'Choose a game', exact: true })
			.selectOption('price_guessing');
		await host.getByLabel('Question mode').selectOption('guess');
		await host.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('5');
		await host.getByLabel('Progression').selectOption('true');
		await host.getByRole('button', { name: 'Prepare next game', exact: true }).click();
		await expect(page.locator('.lobby .game')).toHaveText('Price Guessing');
		for (const device of [page, host, phone])
			await expect(device.locator('[data-presentation-audio]')).toBeVisible();
		await expect
			.poll(async () => (await audio(page)).starts.some((s) => s.loop && s.duration === 40))
			.toBe(true);
		await host.getByRole('button', { name: 'Start game', exact: true }).click();
		for (let round = 0; round < 5; round++) {
			await lockIn(phone, '2.50');
			await revealed(page);
			await host
				.getByRole('button', { name: round === 4 ? 'Final results' : 'Next question', exact: true })
				.click();
		}
		await host.getByRole('button', { name: 'Choose another game', exact: true }).click();
		await host.getByRole('combobox', { name: 'Choose a game', exact: true }).selectOption('trivia');
		await host.getByRole('button', { name: 'Prepare next game', exact: true }).click();
		await expect(page.locator('.lobby .game')).toHaveText('Demo Quiz');
		for (const device of [page, host, phone])
			await expect(device.locator('[data-presentation-audio]')).toHaveCount(0);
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
