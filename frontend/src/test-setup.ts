import { vi } from 'vitest';

// jsdom has no layout, so size bindings only need something to subscribe to.
globalThis.ResizeObserver ??= class implements ResizeObserver {
	observe = vi.fn();
	unobserve = vi.fn();
	disconnect = vi.fn();
};
