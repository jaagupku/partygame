import { expect, test, type Page } from '@playwright/test';
import { serveEditor } from './editor-game';

async function open(page: Page, size = { width: 1440, height: 900 }) {
	await page.setViewportSize(size);
	const saved = await serveEditor(page);
	await page.goto('/definitions/friday_quiz');
	await expect(
		page.getByRole('button', { name: 'What is the capital of Australia?' })
	).toBeVisible();
	return saved;
}
const question = (page: Page) => page.getByRole('textbox', { name: 'Question', exact: true });
const rows = (page: Page) =>
	page.locator('[data-step-card]').evaluateAll((all) => all.map((row) => row.textContent!.trim()));

test('the overview lists the game, counts what needs work and jumps to it', async ({ page }) => {
	await open(page);
	await expect(page.locator('[data-step-card]')).toHaveCount(13);
	await expect(page.getByText('No media file').filter({ visible: true })).toBeVisible();
	const fix = page.getByRole('button', { name: '2 to fix' });
	await fix.click();
	await expect(page.getByRole('button', { name: 'Which city is this?' })).toBeFocused();
	await fix.click();
	await expect(page.getByRole('button', { name: 'What year is it on the Moon?' })).toBeFocused();
	await expect(page.getByRole('button', { name: '3 need a host' })).toBeVisible();
});

test('questions are dragged within a round and into an empty one', async ({ page }) => {
	const saved = await open(page);
	const drag = async (name: string, target: { x: number; y: number }) => {
		const from = (await page.getByRole('button', { name }).boundingBox())!;
		await page.mouse.move(from.x + 40, from.y + 8);
		await page.mouse.down();
		await page.mouse.move(target.x, target.y, { steps: 8 });
		await page.mouse.up();
	};
	const third = (await page.locator('[data-step-card]').nth(2).boundingBox())!;
	await drag('What is the capital of Australia?', { x: 400, y: third.y + third.height - 4 });
	expect((await rows(page))[2]).toContain('What is the capital of Australia?');
	const empty = (await page.locator('[data-empty-round-target]').boundingBox())!;
	await drag('Half-time!', { x: 400, y: empty.y + empty.height / 2 });
	// A drop is not a click: the overview stays.
	await expect(page.locator('[data-empty-round-target]')).toHaveCount(0);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
	expect(saved[0].rounds.map((round) => round.steps.length)).toEqual([4, 4, 4, 1]);
	expect(saved[0].rounds[0].steps[2].title).toBe('What is the capital of Australia?');
	expect(saved[0].rounds[3].steps[0].title).toBe('Half-time!');
});

test('typing shows on the TV and the phone, and undo takes it back', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'What is the capital of Australia?' }).click();
	const preview = page.getByRole('complementary', { name: 'Preview' });
	await question(page).fill('Where does the parliament of Australia sit?');
	await expect(preview.getByText('Where does the parliament of Australia sit?')).toBeVisible();
	await page.getByRole('textbox', { name: 'Option 1' }).fill('Hobart');
	await expect(preview.getByText('Hobart')).toHaveCount(2);
	await page.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect(preview.getByText('Sydney')).toHaveCount(2);
});

test('every answer type opens with both previews and nothing runs off the page', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await open(page);
	await page.getByRole('button', { name: 'What is the capital of Australia?' }).click();
	const next = page.getByRole('button', { name: 'Next question' });
	for (let number = 1; number <= 13; number += 1) {
		const sizes = await page.evaluate(() => {
			const form = document.querySelector('.form')!;
			const phone = document.querySelector('aside .device')!.getBoundingClientRect();
			return {
				form: form.scrollWidth - form.clientWidth,
				page: document.documentElement.scrollWidth - innerWidth,
				phone: phone.height > 300 && phone.bottom <= innerHeight
			};
		});
		expect(sizes, `question ${number}`).toEqual({ form: 0, page: 0, phone: true });
		if (number < 13) await next.click();
	}
	await expect(next).toBeDisabled();
	expect(errors).toEqual([]);
});

test('the answer type and its scoring change together', async ({ page }) => {
	const saved = await open(page);
	await page.getByRole('button', { name: 'Who painted the Mona Lisa?' }).click();
	await page.getByRole('button', { name: /^Answer type/ }).click();
	await page.getByRole('option', { name: /^Number/ }).click();
	const scoring = page.getByRole('group', { name: 'Scoring' });
	await expect(scoring.getByRole('button', { pressed: true })).toContainText('Exact');
	await expect(scoring.getByRole('img', { name: 'Recommended' })).toHaveCount(1);
	await scoring.getByRole('button', { name: 'Closest' }).click();
	await page.getByRole('spinbutton', { name: 'Correct answer' }).fill('1503');
	await page.keyboard.press('Control+s');
	await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
	expect(saved[0].rounds[0].steps[3]).toMatchObject({
		player_input: { kind: 'number' },
		evaluation: { type_: 'closest_number', answer: 1503 }
	});
});

test('a deleted question comes back from the message', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Which of these are planets?' }).hover();
	await page.getByRole('button', { name: 'Delete question 2' }).click();
	await expect(page.locator('[data-step-card]')).toHaveCount(12);
	// The message leaves Save free.
	await page.getByRole('button', { name: 'Save', exact: true }).click({ trial: true });
	await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
	expect((await rows(page))[1]).toContain('Which of these are planets?');
});

test('dialogs keep the keyboard and close with Escape', async ({ page }) => {
	await open(page);
	await page.keyboard.press('?');
	await expect(page.getByRole('dialog', { name: 'Shortcuts' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'Which of these are planets?' }).click();
	await page.keyboard.press('Control+Shift+P');
	const preview = page.getByRole('dialog', { name: 'Preview' });
	await page.keyboard.press('Alt+ArrowDown');
	await expect(preview.getByRole('heading', { level: 2 }).first()).toContainText(
		'3. How many bones'
	);
	await preview.getByRole('button', { name: 'Phone' }).click();
	await expect(preview.locator('.device')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(question(page)).toHaveValue('How many bones does an adult human have?');
});

test('a phone shows the list or the form, not both', async ({ page }) => {
	await open(page, { width: 390, height: 844 });
	await page.getByRole('button', { name: 'Which of these are planets?' }).click();
	await expect(question(page)).toBeVisible();
	await expect(page.locator('[data-step-list]')).toBeHidden();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	await page.getByRole('button', { name: 'Preview' }).click();
	await expect(page.getByRole('dialog', { name: 'Preview' })).toBeVisible();
	await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
	await page.getByRole('button', { name: 'Overview' }).click();
	await expect(page.locator('[data-step-card]').first()).toBeVisible();
	await expect(question(page)).toHaveCount(0);
});

test('the map without labels loads for players and stays under dialogs', async ({ page }) => {
	const tiles: string[] = [];
	await page.route('https://tiles.openfreemap.org/**', async (route) => {
		const url = route.request().url();
		if (url.endsWith('/planet')) {
			await route.fulfill({
				json: {
					tilejson: '3.0.0',
					tiles: ['https://tiles.openfreemap.org/test/{z}/{x}/{y}.pbf'],
					minzoom: 0,
					maxzoom: 14
				}
			});
			return;
		}
		tiles.push(url);
		await route.fulfill({ contentType: 'application/x-protobuf', body: '' });
	});
	await open(page);
	await page.getByRole('button', { name: 'Where is Tartu?' }).click();
	// Only the map library's worker asks for tiles, so they show that it runs.
	await expect.poll(() => tiles.length).toBeGreaterThan(0);

	const map = (await page.locator('.form .leaflet-container').boundingBox())!;
	await page.keyboard.press('Control+Shift+P');
	await expect(page.getByRole('dialog', { name: 'Preview' })).toBeVisible();
	const covered = await page.evaluate(
		([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('[role="dialog"]')),
		[map.x + map.width / 2, map.y + map.height / 2]
	);
	expect(covered).toBe(true);
});
