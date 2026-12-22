import { writable } from 'svelte/store';

export type ToastTone = 'success' | 'status' | 'error';

export type ToastAction = { label: string; run: () => void };

export type ToastMessage = {
	id: string;
	message: string;
	tone: ToastTone;
	/** One button, such as Undo. Using it closes the message. */
	action?: ToastAction;
};

const SUCCESS_TOAST_DURATION_MS = 5_000;

export const toasts = writable<ToastMessage[]>([]);

function createToastId() {
	return `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function dismissToast(id: string) {
	toasts.update((items) => items.filter((item) => item.id !== id));
}

export function showToast(message: string, tone: ToastTone = 'status', action?: ToastAction) {
	const id = createToastId();
	toasts.update((items) => [...items, { id, message, tone, action }]);

	if (tone !== 'error') {
		globalThis.setTimeout(() => dismissToast(id), SUCCESS_TOAST_DURATION_MS);
	}

	return id;
}

export function showStatusToast(message: string, action?: ToastAction) {
	return showToast(message, 'status', action);
}

export function showSuccessToast(message: string) {
	return showToast(message, 'success');
}

export function showErrorToast(message: string, action?: ToastAction) {
	return showToast(message, 'error', action);
}
