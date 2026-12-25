import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentUser } from '#lib/auth-store.js';
import { locale } from '#lib/i18n.js';
import { toasts } from '#lib/toast-store.js';
import { createStepFromTemplate } from './helpers';
import DefinitionEditor from './DefinitionEditor.svelte';

const navigation = vi.hoisted(() => ({ goto: vi.fn(), replaceState: vi.fn() }));
vi.mock('$app/navigation', () => navigation);

function game(): GameDefinition {
	const step = (round: number, number: number, title: string) => ({
		...createStepFromTemplate(round, number, 'trivia'),
		title
	});
	return {
		id: 'quiz',
		title: 'Quiz',
		can_edit: true,
		rounds: [
			{ id: 'round_1', title: 'One', steps: [step(1, 1, 'First'), step(1, 2, 'Second')] },
			{ id: 'round_2', title: 'Two', steps: [step(2, 1, 'Third')] }
		]
	} as GameDefinition;
}

let answer: (url: string, init?: RequestInit) => Response | Promise<Response>;
const sent = () =>
	vi
		.mocked(fetch)
		.mock.calls.filter(([, init]) => init?.method === 'PUT' || init?.method === 'POST')
		.map(([, init]) => JSON.parse(String(init!.body)) as GameDefinition);

beforeEach(() => {
	locale.set('en');
	toasts.set([]);
	currentUser.set({ id: 'me', role: 'user' } as User);
	answer = (_url, init) => Response.json(init?.body ? JSON.parse(String(init.body)) : game());
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init?: RequestInit) => answer(url, init))
	);
	// Too narrow for the previews: they need a real browser.
	vi.stubGlobal('matchMedia', () => ({
		matches: false,
		addEventListener: () => {},
		removeEventListener: () => {}
	}));
	Element.prototype.scrollIntoView = vi.fn();
	Element.prototype.animate ??= vi.fn();
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

async function open() {
	const view = render(DefinitionEditor, { definitionId: 'quiz' });
	await screen.findByRole('button', { name: 'First' });
	return view;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('game editor', () => {
	it('saves the text for after the reveal, trimmed', async () => {
		await open();
		await click('Second');
		const note = () => screen.queryByRole('textbox', { name: 'After the reveal' });
		await fireEvent.input(note()!, { target: { value: ' The Night Watch ' } });
		await click('Save');
		await waitFor(() => expect(sent()).toHaveLength(1));
		expect(sent()[0].rounds[0].steps[1].reveal_note).toBe('The Night Watch');
		expect(sent()[0].rounds[0].steps[0].reveal_note).toBeUndefined();
	});

	it('offers large text only where the TV has room for it', async () => {
		const quiz = game();
		const [first, second] = quiz.rounds[0].steps;
		first.body = second.body = '🍲🎁';
		second.player_input.kind = 'buzzer';
		first.body_large = true;
		answer = (_url, init) => Response.json(init?.body ? JSON.parse(String(init.body)) : quiz);
		await open();
		await click('Second');
		await fireEvent.click(screen.getByRole('switch', { name: 'Show text large' }));
		await click('Save');
		await waitFor(() => expect(sent()).toHaveLength(1));
		const [savedFirst, savedSecond] = sent()[0].rounds[0].steps;
		expect(savedSecond.body_large).toBe(true);
		expect(savedFirst.body_large).toBeUndefined();
	});

	it('opens a question from the overview and undoes a change to it', async () => {
		await open();
		const undo = screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement;
		expect(undo.disabled).toBe(true);
		await click('Second');
		const title = () => screen.getByRole('textbox', { name: 'Question' }) as HTMLTextAreaElement;
		expect(title().value).toBe('Second');
		const field = title();
		await fireEvent.input(field, { target: { value: 'Changed' } });
		expect(undo.disabled).toBe(false);
		await fireEvent.click(undo);
		await waitFor(() => expect(title().value).toBe('Second'));
		// The form stays, so the page does not jump.
		expect(title()).toBe(field);
		await click('Redo');
		await waitFor(() => expect(title().value).toBe('Changed'));
	});

	it('deletes at once and puts the question back from the message', async () => {
		await open();
		await click('Delete question 1');
		expect(screen.queryByRole('button', { name: 'First' })).toBeNull();
		const [toast] = get(toasts);
		expect(toast).toMatchObject({ message: 'Question deleted', action: { label: 'Undo' } });
		toast.action!.run();
		await screen.findByRole('button', { name: 'First' });
		await click(/^Saved?$/);
		expect(sent()[0].rounds[0].steps.map((step) => step.title)).toEqual(['First', 'Second']);
	});

	it('gives a question added in between an ID of its own', async () => {
		await open();
		await click('Add after question 1');
		await fireEvent.click(
			within(screen.getByRole('dialog')).getByRole('button', { name: /^Trivia/ })
		);
		await click('Save');
		const steps = sent()[0].rounds.flatMap((round) => round.steps);
		expect(steps).toHaveLength(4);
		expect(new Set(steps.map((step) => step.id)).size).toBe(4);
		expect(steps[1].title).toBe('Step 3');
	});

	it('asks before deleting a round that has questions', async () => {
		await open();
		await fireEvent.click(screen.getAllByRole('button', { name: 'Delete Two' })[0]);
		await click('Delete round');
		expect(screen.queryByRole('button', { name: 'Third' })).toBeNull();
	});

	it('keeps what was typed while saving', async () => {
		await open();
		await click('First');
		let finish = () => {};
		answer = (_url, init) =>
			new Promise((resolve) => {
				finish = () => resolve(Response.json(JSON.parse(String(init!.body))));
			});
		await click('Quiz');
		const name = screen.getByRole('textbox', { name: 'Game name' }) as HTMLInputElement;
		await fireEvent.input(name, { target: { value: 'New name' } });
		await fireEvent.blur(name);
		await click('Save');
		const title = screen.getByRole('textbox', { name: 'Question' }) as HTMLTextAreaElement;
		await fireEvent.input(title, { target: { value: 'Typed meanwhile' } });
		finish();
		await screen.findByRole('button', { name: 'Save' });
		expect(title.value).toBe('Typed meanwhile');
	});

	it('offers to try again when the server cannot be reached', async () => {
		await open();
		answer = () => Promise.reject(new TypeError('offline'));
		await fireEvent.keyDown(window, { key: 's', ctrlKey: true });
		await waitFor(() => expect(get(toasts)[0]?.action?.label).toBe('Try again'));
		expect(screen.getByRole('button', { name: /Save/ })).toBeTruthy();
	});

	it('starts a new game with its first question and keeps it open after saving', async () => {
		render(DefinitionEditor, {});
		expect(screen.getByRole('heading', { name: 'Pick your first question' })).toBeTruthy();
		await click(/^Buzzer/);
		const title = screen.getByRole('textbox', { name: 'Question' }) as HTMLTextAreaElement;
		expect(document.activeElement).toBe(title);
		await click('Save');
		await waitFor(() => expect(navigation.replaceState).toHaveBeenCalledOnce());
		expect(sent()[0].rounds[0].steps[0].player_input.kind).toBe('buzzer');
		expect(screen.getByRole('textbox', { name: 'Question' })).toBe(title);
	});

	it('says when a game cannot be edited', async () => {
		answer = () => Response.json({ ...game(), can_edit: false });
		render(DefinitionEditor, { definitionId: 'quiz' });
		await screen.findByRole('heading', { name: 'This game can’t be edited' });
	});
});
