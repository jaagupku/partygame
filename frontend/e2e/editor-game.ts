import type { Page } from '@playwright/test';

type Json = Record<string, unknown>;

let number = 0;
/** One question as the server returns it. */
function step(
	title: string,
	input: Json,
	evaluation: Json,
	seconds: number | null,
	more: Json = {}
) {
	number += 1;
	return {
		id: `step_${number}`,
		title,
		body: '',
		timer: { seconds, enforced: false },
		player_input: { kind: 'text', prompt: '', placeholder: '', options: [], ...input },
		evaluation: { type_: 'none', points: 100, answer: null, ...evaluation },
		host_behavior: { reveal_answers: true, show_submissions: true, allow_custom_points: true },
		...more
	};
}
const choice = (title: string, options: string[], answer: string, seconds = 20, more: Json = {}) =>
	step(title, { kind: 'radio', options }, { type_: 'exact_text', answer }, seconds, more);
const image = (src: string, reveal: Json = {}) => ({
	media: { type_: 'image', src, reveal: 'none', loop: false, ...reveal }
});
const map = {
	initial_center: { lat: 58.6, lng: 24.9 },
	initial_zoom: 7,
	min_zoom: 2,
	max_zoom: 18,
	selection_mode: 'point',
	bounds: { south: 57.4, west: 21.5, north: 59.8, east: 28.3 },
	base_layer: 'light_nolabels'
};

/** A game with every answer type, two things to fix and a few questions for a host. */
export function editorGame() {
	number = 0;
	return {
		id: 'friday_quiz',
		title: 'Friday quiz',
		description: '',
		visibility: 'private',
		can_edit: true,
		theme: { mode: 'system', palette: 'party' },
		rounds: [
			{
				id: 'round_1',
				title: 'Warm-up',
				steps: [
					choice(
						'What is the capital of Australia?',
						['Sydney', 'Canberra', 'Melbourne', 'Perth'],
						'Canberra'
					),
					step(
						'Which of these are planets?',
						{ kind: 'checkbox', options: ['Mars', 'Pluto', 'Venus', 'Moon', 'Saturn'] },
						{
							type_: 'multi_select_weighted',
							answer: {
								option_scores: [
									{ option: 'Mars', points: 50 },
									{ option: 'Pluto', points: -25 },
									{ option: 'Venus', points: 50 },
									{ option: 'Moon', points: -25 },
									{ option: 'Saturn', points: 50 }
								]
							}
						},
						30
					),
					step(
						'How many bones does an adult human have?',
						{ kind: 'number' },
						{
							type_: 'closest_number',
							answer: 206,
							number_bands: [
								{ distance: 5, points: 75, label: '' },
								{ distance: 20, points: 25, label: '' }
							]
						},
						30
					),
					step(
						'Who painted the Mona Lisa?',
						{},
						{ type_: 'exact_text', answer: ['Leonardo da Vinci', 'Da Vinci'], max_distance: 2 },
						30
					)
				]
			},
			{
				id: 'round_2',
				title: 'Look closely',
				steps: [
					step(
						'Which animal is this?',
						{},
						{ type_: 'exact_text', answer: ['Tiger'], max_distance: 2 },
						45,
						image('/e2e/picture.svg', { reveal: 'blur_to_clear', blur_amount: 24 })
					),
					choice('Which city is this?', ['Tallinn', 'Riga', 'Oslo'], 'Tallinn', 20, image('')),
					step(
						'Where is Tartu?',
						{ kind: 'map', map },
						{
							type_: 'map_distance',
							answer: {
								correct_point: { lat: 58.38, lng: 26.72 },
								scoring_mode: 'bands',
								max_points: 200,
								bands: [
									{ distance_m: 5000, points: 200, label: 'Same city' },
									{ distance_m: 30000, points: 100, label: 'Close' },
									{ distance_m: 80000, points: 50, label: '' }
								]
							}
						},
						40
					),
					step('Name this song', { kind: 'buzzer' }, { type_: 'host_judged', answer: '' }, null, {
						media: { type_: 'audio', src: '/e2e/song.mp3', reveal: 'none', loop: false }
					})
				]
			},
			{
				id: 'round_3',
				title: 'Creative',
				steps: [
					step(
						'Draw a cat riding a bicycle',
						{ kind: 'drawing' },
						{ type_: 'favorite_vote', points: 50 },
						90
					),
					step(
						'Order these from oldest to newest',
						{ kind: 'ordering', options: ['Radio', 'Steam engine', 'Internet', 'Television'] },
						{
							type_: 'ordering_match',
							answer: ['Steam engine', 'Radio', 'Television', 'Internet']
						},
						45
					),
					step(
						'What year is it on the Moon?',
						{ kind: 'number' },
						{ type_: 'exact_number', answer: '' },
						20
					),
					step('Best excuse for being late?', {}, { type_: 'host_judged', answer: '' }, 60),
					step('Half-time!', { kind: 'none' }, { type_: 'none', points: 0 }, null)
				]
			},
			{ id: 'round_4', title: 'Finale', steps: [] }
		]
	};
}

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#24506b"/><circle cx="70" cy="48" r="30" fill="#e9a03b"/><path d="M52 24l6 18-14-6zM88 24l-6 18 14-6z" fill="#7b3f16"/></svg>`;

/** Answers the editor's requests in the browser. `saved` gets every game it sends. */
export async function serveEditor(page: Page, game = editorGame(), user: Json | null = {}) {
	const saved: ReturnType<typeof editorGame>[] = [];
	await page.route('**/e2e/picture.svg', (route) =>
		route.fulfill({ contentType: 'image/svg+xml', body: PICTURE })
	);
	await page.route('**/e2e/song.mp3', (route) => route.fulfill({ status: 404 }));
	await page.route('**/api/v1/**', async (route) => {
		const request = route.request();
		const { pathname } = new URL(request.url());
		if (pathname === '/api/v1/auth/me') {
			await route.fulfill({
				json: user && { id: 'me', username: 'Me', email: 'me@example.com', role: 'user', ...user }
			});
		} else if (request.method() === 'GET') {
			await route.fulfill({ json: game });
		} else if (pathname.startsWith('/api/v1/media')) {
			await route.fulfill({ json: { id: 'upload', public_url: '/e2e/picture.svg' } });
		} else {
			const sent = request.postDataJSON();
			saved.push(sent);
			await route.fulfill({ json: { ...sent, can_edit: true } });
		}
	});
	return saved;
}
