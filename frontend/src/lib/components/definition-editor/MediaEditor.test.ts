import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locale } from '#lib/i18n.js';
import { createStepFromTemplate } from './helpers';
import MediaEditor from './MediaEditor.svelte';

let frame: FrameRequestCallback | undefined;

beforeEach(() => {
	locale.set('en');
	vi.spyOn(performance, 'now').mockReturnValue(0);
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
		frame = callback;
		return 1;
	});
	vi.stubGlobal('cancelAnimationFrame', () => (frame = undefined));
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function open(curve?: RevealCurve) {
	const step = {
		...createStepFromTemplate(1, 1, 'trivia'),
		title: 'Picture',
		media: {
			type_: 'image',
			src: '/picture.png',
			reveal: 'blur_to_clear',
			loop: false,
			blur_amount: 20,
			blur_reveal_curve: curve
		}
	} as StepDefinition;
	render(MediaEditor, { step, uploading: false, showAdvancedFields: true, onUploadMedia: vi.fn() });
}

const blur = () =>
	Number(/blur\((.+)px\)/.exec(screen.getByAltText<HTMLImageElement>('Picture').style.filter)![1]);

async function at(ms: number) {
	frame!(ms);
	await tick();
}

describe('reveal in the small picture', () => {
	it('plays at the chosen speed and goes back to the start', async () => {
		open([0.7, 0.09, 0.91, 0.11]);
		expect(blur()).toBe(20);
		await fireEvent.click(screen.getByRole('button', { name: 'Play' }));
		await at(1500);
		expect(blur()).toBeGreaterThan(17);
		expect(blur()).toBeLessThan(20);
		await at(3000);
		expect(blur()).toBe(0);
		await at(3800);
		expect(blur()).toBe(20);
		expect(frame).toBeUndefined();
	});

	it('plays when the speed changes', async () => {
		open();
		await fireEvent.input(screen.getByLabelText('Y1'), { target: { value: '0.5' } });
		await at(1500);
		expect(blur()).toBeLessThan(20);
	});
});
