import { flushSync } from 'svelte';

export type DropTarget = { key: string; roundIndex: number; stepIndex: number };

const DRAG_DISTANCE = 6;
const SCROLL_EDGE = 72;

/**
 * Dragging questions within and between rounds, shared by the overview and the question list.
 *
 * Rows carry `data-step-card` with `data-round-index` and `data-step-index`; a round without
 * questions has `data-empty-round-target`. Rows stay in place while dragging, so the drop line is
 * the only thing that moves.
 */
export class StepDrag {
	draggedKey = $state<string | null>(null);
	target = $state<DropTarget | null>(null);
	pointer = $state.raw({ x: 0, y: 0 });
	/** The list that scrolls when the pointer is near its edge. */
	scroller: HTMLElement | null = null;

	#onDrop: (stepKey: string, roundIndex: number, stepIndex: number) => void;
	#pending: { key: string; pointerId: number; x: number; y: number } | null = null;
	#ignoreClick = false;
	#frame = 0;

	constructor(onDrop: (stepKey: string, roundIndex: number, stepIndex: number) => void) {
		this.#onDrop = onDrop;
	}

	/** Whether the pointer is down on a row, dragged or not yet. */
	get active() {
		return this.#pending !== null;
	}

	start = (event: PointerEvent, stepKey: string) => {
		if (event.button !== 0 || this.#pending) return;
		// A finger on the row scrolls the list; only the handle drags.
		if (event.pointerType === 'touch' && !(event.target as Element).closest('[data-drag-handle]')) {
			return;
		}
		this.#ignoreClick = false;
		this.#pending = {
			key: stepKey,
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY
		};
	};

	move = (event: PointerEvent) => {
		if (event.pointerId !== this.#pending?.pointerId) return;
		this.pointer = { x: event.clientX, y: event.clientY };
		if (!this.draggedKey) {
			const { x, y, key } = this.#pending;
			if (Math.hypot(event.clientX - x, event.clientY - y) < DRAG_DISTANCE) return;
			this.#ignoreClick = true;
			// Empty rounds open up to be dropped on before the first target is looked up.
			flushSync(() => (this.draggedKey = key));
			this.#frame = requestAnimationFrame(this.#scroll);
		}
		this.#findTarget();
	};

	end = (event: PointerEvent) => {
		if (event.pointerId !== this.#pending?.pointerId) return;
		if (this.draggedKey) {
			this.pointer = { x: event.clientX, y: event.clientY };
			this.#findTarget();
			if (this.target) {
				this.#onDrop(this.draggedKey, this.target.roundIndex, this.target.stepIndex);
			}
		}
		this.cancel();
	};

	cancel = () => {
		cancelAnimationFrame(this.#frame);
		this.#lastFrame = 0;
		this.#pending = null;
		this.draggedKey = null;
		this.target = null;
	};

	/** Browsers send a click after a drop; that one must not open the question. */
	isClick(event: MouseEvent) {
		return !this.#ignoreClick || event.detail === 0;
	}

	isTarget(roundIndex: number, stepIndex: number) {
		return this.target?.roundIndex === roundIndex && this.target.stepIndex === stepIndex;
	}

	#pointerInside() {
		const rect = this.scroller?.getBoundingClientRect();
		const { x, y } = this.pointer;
		return rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
			? rect
			: null;
	}

	#findTarget() {
		const { x, y } = this.pointer;
		const element = this.#pointerInside() ? document.elementFromPoint(x, y) : null;
		this.target = dropTargetAt(element, y);
	}

	#lastFrame = 0;
	#scroll = (time: number) => {
		const elapsed = this.#lastFrame ? Math.min(time - this.#lastFrame, 32) : 0;
		this.#lastFrame = time;
		const rect = this.#pointerInside();
		if (rect && this.scroller) {
			const { y } = this.pointer;
			const edge = Math.min(SCROLL_EDGE, rect.height / 3);
			const speed =
				y < rect.top + edge
					? -Math.min(1, (rect.top + edge - y) / edge)
					: y > rect.bottom - edge
						? Math.min(1, (y - rect.bottom + edge) / edge)
						: 0;
			const before = this.scroller.scrollTop;
			this.scroller.scrollTop += speed * elapsed * 0.7;
			if (this.scroller.scrollTop !== before) this.#findTarget();
		}
		this.#frame = requestAnimationFrame(this.#scroll);
	};
}

function dropTargetAt(element: Element | null, pointerY: number): DropTarget | null {
	const target = (roundIndex: number, stepIndex: number) => ({
		key: `round-${roundIndex}-index-${stepIndex}`,
		roundIndex,
		stepIndex
	});
	const empty = element?.closest<HTMLElement>('[data-empty-round-target]');
	if (empty) return target(Number(empty.dataset.roundIndex), 0);
	const row = element?.closest<HTMLElement>('[data-step-card]');
	if (!row) return null;
	const rect = row.getBoundingClientRect();
	const after = rect.height > 0 && pointerY > rect.top + rect.height / 2 ? 1 : 0;
	return target(Number(row.dataset.roundIndex), Number(row.dataset.stepIndex) + after);
}
