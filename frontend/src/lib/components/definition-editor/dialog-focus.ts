import { tick } from 'svelte';

/** Moves the focus into a dialog and gives it back when the dialog closes. */
export function dialogFocus(node: HTMLElement) {
	const before = document.activeElement as HTMLElement | null;
	// Moving the dialog to the end of the page would drop a focus set right away.
	void tick().then(() => (node.querySelector<HTMLElement>('[data-autofocus]') ?? node).focus());
	return () => before?.focus?.();
}

/** Keeps Tab going round inside the dialog. */
export function keepTabInside(event: KeyboardEvent & { currentTarget: HTMLElement }) {
	if (event.key !== 'Tab') return;
	const stops = [
		...event.currentTarget.querySelectorAll<HTMLElement>(
			'button:enabled, input, select, textarea, a[href]'
		)
	];
	const edge = event.shiftKey ? stops[0] : stops.at(-1);
	if (document.activeElement === edge || document.activeElement === event.currentTarget) {
		event.preventDefault();
		(event.shiftKey ? stops.at(-1) : stops[0])?.focus();
	}
}
