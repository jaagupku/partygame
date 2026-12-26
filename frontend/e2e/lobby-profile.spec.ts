import { expect, test } from '@playwright/test';

test('a player changes name and picture in the lobby until the game starts', async ({
	browser,
	page: tv
}, testInfo) => {
	await tv
		.context()
		.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	const created = await tv.request.post('/api/v1/lobby/create', {
		data: { game_type: 'trivia', definition_id: 'quiz_demo', host_enabled: false }
	});
	expect(created.ok()).toBeTruthy();
	const lobby = await created.json();
	await tv.goto(`/host/${lobby.join_code}`);

	const context = await browser.newContext({
		baseURL: new URL(tv.url()).origin,
		viewport: { width: 390, height: 664 }
	});
	await context.addInitScript(() => localStorage.setItem('partygame-locale', JSON.stringify('en')));
	const phone = await context.newPage();
	await phone.goto(`/play?join_code=${lobby.join_code}`);
	await phone.getByRole('textbox', { name: 'Name', exact: true }).fill('Alise');
	await phone.getByRole('button', { name: 'Join', exact: true }).click();
	const edit = phone.getByRole('button', { name: 'Change name or picture' });
	const onTv = (name: string) => tv.getByRole('button', { name });
	await expect(onTv('Alise')).toBeVisible();

	// Leaving without saving keeps everything.
	await edit.click();
	const name = phone.getByRole('textbox', { name: 'Name', exact: true });
	await name.fill('Nobody');
	await phone.getByRole('button', { name: 'Cancel' }).click();
	await expect(phone.locator('header')).toContainText('Alise');

	await edit.click();
	await expect(name).toHaveValue('Alise');
	await name.fill('Alice');
	await phone.getByRole('button', { name: 'Whale' }).click();
	// The lobby refreshes every three seconds; typing must survive it.
	await phone.waitForTimeout(3500);
	await expect(name).toHaveValue('Alice');
	await phone.getByRole('button', { name: 'Save' }).click();
	await expect(phone.locator('header')).toContainText('Alice');
	await expect(onTv('Alice')).toBeVisible();
	await expect(onTv('Alice').locator('img')).toHaveAttribute('src', '/avatars/whale.svg');
	await phone.screenshot({ path: testInfo.outputPath('lobby.png') });

	// Own photo.
	await edit.click();
	await phone.screenshot({ path: testInfo.outputPath('edit.png') });
	await phone.getByLabel('Use Camera / Photo').setInputFiles({
		name: 'me.png',
		mimeType: 'image/png',
		buffer: await phone.screenshot()
	});
	await expect(phone.getByRole('button', { name: 'Save' })).toHaveCount(0);
	await phone.screenshot({ path: testInfo.outputPath('crop.png') });
	await phone.getByRole('button', { name: 'Use this photo' }).click();
	await phone.getByRole('button', { name: 'Save' }).click();
	await expect(onTv('Alice').locator('img')).toHaveAttribute('src', /\/api\/v1\/media\//);

	// The change is remembered for the next game and survives a reload.
	await expect(edit).toBeVisible();
	await phone.reload();
	await expect(phone.locator('header')).toContainText('Alice');
	const remembered = await phone.evaluate(() => JSON.parse(localStorage.playerProfile));
	expect(remembered).toMatchObject({ name: 'Alice', avatar_kind: 'custom' });

	// Once the game starts there is no way in, and the server refuses too.
	await phone.getByRole('button', { name: 'Start game' }).click();
	await expect(edit).toHaveCount(0);
	const player = await phone.evaluate(() => JSON.parse(localStorage.playerData));
	const late = await phone.request.put(`/api/v1/lobby/${lobby.id}/players/${player.id}`, {
		data: { name: 'Late' }
	});
	expect(late.status()).toBe(409);
	await context.close();
});
