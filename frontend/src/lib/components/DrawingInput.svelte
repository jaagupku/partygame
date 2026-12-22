<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import {
		DRAWING_COLORS,
		DEFAULT_DRAWING_CANVAS,
		drawingCanvasFor,
		type DrawingCanvasSize,
		encodeDrawingSubmission,
		decodeDrawingSubmission,
		simplifyDrawingPoints
	} from '#lib/drawing-codec.js';
	import { DRAWING_LIMITS, getDrawingLimitUsage } from '#lib/drawing-limits.js';
	import { messages } from '#lib/i18n.js';

	interface DrawingInputProps {
		disabled: boolean;
		mode?: 'live' | 'preview';
		resetKey?: string;
		showSubmit?: boolean;
		onSubmit: (drawing: DrawingSubmission) => void;
		initialDrawing?: DrawingSubmission | null;
		onChange?: (drawing: DrawingSubmission | null) => void;
	}

	let {
		disabled,
		mode = 'live',
		resetKey = '',
		showSubmit = true,
		onSubmit,
		initialDrawing = null,
		onChange
	}: DrawingInputProps = $props();
	const BRUSHES = [
		{ size: 4, dot: 8, label: 'thinBrush' },
		{ size: 8, dot: 14, label: 'mediumBrush' },
		{ size: 16, dot: 24, label: 'thickBrush' }
	] as const;
	let canvas: HTMLCanvasElement;
	let selectedColor = $state('#0f172a');
	let eraserEnabled = $state(false);
	let brushSize = $state<number>(8);
	let strokes = $state<DrawingStroke[]>(
		untrack(() => (initialDrawing ? decodeDrawingSubmission(initialDrawing) : []))
	);
	let redoStrokes = $state<DrawingStroke[]>([]);
	// A blank canvas takes the shape of the space it has. From the first line on it keeps that
	// shape, so turning the phone or a sliding address bar never bends the drawing.
	let areaWidth = $state(0);
	let areaHeight = $state(0);
	let canvasSize = $state.raw<DrawingCanvasSize>(
		untrack(() =>
			initialDrawing ? { w: initialDrawing.w, h: initialDrawing.h } : DEFAULT_DRAWING_CANVAS
		)
	);
	const started = $derived(strokes.length > 0 || redoStrokes.length > 0);
	$effect(() => {
		if (!started && areaWidth && areaHeight) canvasSize = drawingCanvasFor(areaWidth, areaHeight);
	});
	let activeStroke = $state<DrawingStroke | null>(null);
	let clearConfirming = $state(false);
	let clearConfirmTimeout: number | null = null;
	let lastResetKey = $state<string | undefined>(undefined);

	const hasDrawing = $derived(strokes.length > 0);
	const canUndo = $derived(strokes.length > 0);
	const canRedo = $derived(redoStrokes.length > 0);
	const submission = $derived<DrawingSubmission>(buildPreviewSubmission());
	const limitUsage = $derived(getDrawingLimitUsage(submission));
	const submitDisabled = $derived(mode === 'preview' || limitUsage.overLimit);

	onDestroy(() => {
		resetClearConfirmation();
	});

	$effect(() => {
		if (lastResetKey === undefined) {
			lastResetKey = resetKey;
			return;
		}
		if (resetKey === lastResetKey) {
			return;
		}
		lastResetKey = resetKey;
		resetDrawing();
	});

	function pointFromEvent(event: PointerEvent): DrawingPoint {
		const rect = canvas.getBoundingClientRect();
		return {
			x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
			y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
		};
	}

	function beginStroke(event: PointerEvent) {
		if (disabled) {
			return;
		}
		canvas.setPointerCapture(event.pointerId);
		if (redoStrokes.length > 0) {
			redoStrokes = [];
		}
		const stroke: DrawingStroke = {
			color: eraserEnabled ? '#ffffff' : selectedColor,
			size: eraserEnabled ? Math.max(brushSize * 2, 16) : brushSize,
			eraser: eraserEnabled,
			points: [pointFromEvent(event)]
		};
		activeStroke = stroke;
		strokes = [...strokes, stroke];
	}

	function continueStroke(event: PointerEvent) {
		if (!activeStroke || disabled) {
			return;
		}
		const point = pointFromEvent(event);
		const lastPoint = activeStroke.points.at(-1);
		if (lastPoint && Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < 0.004) {
			return;
		}
		activeStroke.points = [...activeStroke.points, point];
		strokes = [...strokes.slice(0, -1), activeStroke];
	}

	function endStroke() {
		if (!activeStroke) return;
		if (activeStroke) {
			const simplifiedStroke = {
				...activeStroke,
				points: simplifyDrawingPoints(activeStroke.points)
			};
			strokes = [...strokes.slice(0, -1), simplifiedStroke];
		}
		activeStroke = null;
		onChange?.(strokes.length ? buildSubmission() : null);
	}

	function undoStroke() {
		if (disabled || !canUndo) {
			return;
		}
		const undoneStroke = strokes.at(-1);
		if (!undoneStroke) {
			return;
		}
		resetClearConfirmation();
		activeStroke = null;
		strokes = strokes.slice(0, -1);
		redoStrokes = [...redoStrokes, undoneStroke];
		onChange?.(strokes.length ? buildSubmission() : null);
	}

	function redoStroke() {
		if (disabled || !canRedo) {
			return;
		}
		const redoneStroke = redoStrokes.at(-1);
		if (!redoneStroke) {
			return;
		}
		resetClearConfirmation();
		activeStroke = null;
		redoStrokes = redoStrokes.slice(0, -1);
		strokes = [...strokes, redoneStroke];
		onChange?.(buildSubmission());
	}

	function clearDrawing() {
		if (disabled) {
			return;
		}
		if (!clearConfirming) {
			clearConfirming = true;
			if (clearConfirmTimeout !== null) {
				window.clearTimeout(clearConfirmTimeout);
			}
			clearConfirmTimeout = window.setTimeout(() => {
				clearConfirming = false;
				clearConfirmTimeout = null;
			}, 2200);
			return;
		}
		resetClearConfirmation();
		resetDrawing();
		onChange?.(null);
	}

	function resetDrawing() {
		strokes = [];
		redoStrokes = [];
		activeStroke = null;
		resetClearConfirmation();
	}

	function resetClearConfirmation() {
		if (clearConfirmTimeout !== null) {
			window.clearTimeout(clearConfirmTimeout);
			clearConfirmTimeout = null;
		}
		clearConfirming = false;
	}

	function buildSubmission(): DrawingSubmission {
		return encodeDrawingSubmission(strokes, { size: canvasSize });
	}

	function buildPreviewSubmission(): DrawingSubmission {
		return encodeDrawingSubmission(strokes, { simplify: false, size: canvasSize });
	}

	export function getDraftSubmission(): DrawingSubmission | undefined {
		if (!hasDrawing) {
			return undefined;
		}
		return buildSubmission();
	}

	function submitDrawing() {
		if (disabled || submitDisabled || !hasDrawing) {
			return;
		}
		onSubmit(buildSubmission());
	}
</script>

{#snippet tool(
	label: string,
	icon: string,
	onclick: () => void,
	toolDisabled: boolean,
	active = false,
	danger = false
)}
	<button
		type="button"
		class="tool"
		class:active
		class:danger
		disabled={disabled || toolDisabled}
		aria-label={label}
		title={label}
		aria-pressed={active || undefined}
		{onclick}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
	</button>
{/snippet}

<div class="drawing-input-root">
	<div class="drawing-input-area" bind:clientWidth={areaWidth} bind:clientHeight={areaHeight}>
		<div class="drawing-input-shell" style:--aspect={canvasSize.w / canvasSize.h}>
			<DrawingDisplay drawing={submission} className="drawing-input-display" />
			<canvas
				bind:this={canvas}
				class="drawing-input-canvas"
				width={canvasSize.w}
				height={canvasSize.h}
				onpointerdown={beginStroke}
				onpointermove={continueStroke}
				onpointerup={endStroke}
				onpointercancel={endStroke}
				onpointerleave={endStroke}
			></canvas>
		</div>
	</div>
	{#if limitUsage.nearLimit || limitUsage.overLimit}
		<p
			class="limit"
			class:over={limitUsage.overLimit}
			role={limitUsage.overLimit ? 'alert' : 'status'}
		>
			{limitUsage.overLimit
				? $messages.gameplay.drawingLimitExceeded(
						limitUsage.strokes,
						DRAWING_LIMITS.maxStrokes,
						limitUsage.points,
						DRAWING_LIMITS.maxPoints
					)
				: $messages.gameplay.drawingLimitWarning(
						limitUsage.strokes,
						DRAWING_LIMITS.maxStrokes,
						limitUsage.points,
						DRAWING_LIMITS.maxPoints
					)}
		</p>
	{/if}
	<div class="drawing-colors">
		{#each DRAWING_COLORS as color (color)}
			<button
				type="button"
				class="drawing-color"
				class:active={selectedColor === color && !eraserEnabled}
				style:--drawing-color={color}
				aria-label={$messages.gameplay.drawingColor(color)}
				aria-pressed={selectedColor === color && !eraserEnabled}
				{disabled}
				onclick={() => {
					selectedColor = color;
					eraserEnabled = false;
					resetClearConfirmation();
				}}
			>
				<span></span>
			</button>
		{/each}
	</div>
	<div class="drawing-tool-actions">
		{#each BRUSHES as brush (brush.size)}
			<button
				type="button"
				class="tool"
				class:active={brushSize === brush.size}
				aria-label={$messages.phone[brush.label]}
				aria-pressed={brushSize === brush.size}
				{disabled}
				onclick={() => (brushSize = brush.size)}
			>
				<span class="dot" style:width={`${brush.dot}px`} style:height={`${brush.dot}px`}></span>
			</button>
		{/each}
		{@render tool(
			$messages.gameplay.eraser,
			'M8 20h12M5.5 13.5L14 5l6 6-8.5 8.5H8.5L5 16c-.7-.7-.7-1.8.5-2.5zM9.5 9.5l6 6',
			() => {
				eraserEnabled = !eraserEnabled;
				resetClearConfirmation();
			},
			false,
			eraserEnabled
		)}
		{@render tool(
			$messages.gameplay.undoDrawingStroke,
			'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
			undoStroke,
			!canUndo
		)}
		{@render tool(
			$messages.gameplay.redoDrawingStroke,
			'M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3',
			redoStroke,
			!canRedo
		)}
		{@render tool(
			clearConfirming ? `${$messages.gameplay.clearDrawing}?` : $messages.gameplay.clearDrawing,
			clearConfirming
				? 'M4 12.5l5 5L20 6.5'
				: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
			clearDrawing,
			!hasDrawing,
			false,
			clearConfirming
		)}
	</div>
	{#if showSubmit}
		<div class="phone-actions">
			<button
				type="button"
				class="phone-action"
				onclick={submitDrawing}
				disabled={disabled || submitDisabled || !hasDrawing}
			>
				{$messages.phone.done}
			</button>
		</div>
	{/if}
</div>

<style>
	.drawing-input-root {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 10px;
	}
	.drawing-input-area {
		display: grid;
		min-height: 200px;
		flex: 1;
		container-type: size;
		margin-inline: -10px;
		place-items: center;
	}
	.drawing-input-shell {
		position: relative;
		width: min(100cqw, 100cqh * var(--aspect));
		overflow: hidden;
		border-radius: 20px;
		background: var(--party-paper);
		touch-action: none;
	}
	.drawing-input-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		cursor: crosshair;
		touch-action: none;
	}
	.drawing-colors,
	.drawing-tool-actions {
		display: flex;
		flex-shrink: 0;
	}
	.drawing-color {
		display: grid;
		height: 38px;
		flex: 1 1 0;
		place-items: center;
	}
	.drawing-color span {
		width: 27px;
		height: 27px;
		border: 1px solid var(--party-border);
		border-radius: 50%;
		background: var(--drawing-color);
	}
	.drawing-color.active span {
		box-shadow:
			0 0 0 2px var(--party-bg-a),
			0 0 0 5px var(--party-primary-ink);
	}
	.drawing-tool-actions {
		gap: 6px;
	}
	.tool {
		display: grid;
		height: 46px;
		min-width: 0;
		flex: 1 1 0;
		border-radius: 14px;
		background: var(--party-surface);
		place-items: center;
	}
	.tool.active {
		background: var(--party-muted-control);
		box-shadow: inset 0 0 0 2px var(--party-primary-ink);
	}
	.tool.danger {
		background: var(--party-danger);
		color: var(--party-on-danger);
	}
	.tool:disabled {
		cursor: default;
		opacity: 0.4;
	}
	.tool svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.dot {
		border-radius: 50%;
		background: currentColor;
	}
	/* A phone held sideways: the tools stand beside the canvas. */
	@media (orientation: landscape) and (max-height: 540px) {
		.drawing-input-root {
			display: grid;
			align-content: center;
			gap: 8px 20px;
			grid-template-columns: minmax(0, 1fr) min(340px, 46%);
			grid-template-rows: minmax(0, 1fr) repeat(4, auto) minmax(0, 1fr);
		}
		.drawing-input-area {
			min-height: 120px;
			margin-inline: 0;
			grid-row: 1 / -1;
		}
		.drawing-input-root > :not(.drawing-input-area) {
			grid-column: 2;
		}
		.drawing-input-root > :nth-child(2) {
			grid-row: 2;
		}
	}
	.limit {
		color: var(--party-subtle);
		font-size: 13px;
		font-weight: 600;
	}
	.over {
		color: var(--party-danger);
	}
</style>
