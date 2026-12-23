<script lang="ts">
	import 'iconify-icon';
	import { DEFAULT_REVEAL_CURVE, normalizeRevealCurve } from '#lib/media/image-reveal.js';
	import { messages } from '#lib/i18n.js';
	import NumberField from './NumberField.svelte';

	type CurveKey = 'blur_reveal_curve' | 'blur_circle_reveal_curve' | 'zoom_reveal_curve';

	type Props = {
		media: ImageMediaDefinition;
		curveKey: CurveKey;
		label: string;
		/** Shows the reveal at this speed. */
		onplay: () => void;
	};

	let { media, curveKey, label, onplay }: Props = $props();
	let activeHandle = $state<0 | 1 | null>(null);
	let graphElement = $state<SVGSVGElement | null>(null);

	const graphSize = 100;
	const curve = $derived(normalizeRevealCurve(media[curveKey]));
	const curvePath = $derived(
		`M 0 ${graphSize} C ${curve[0] * graphSize} ${(1 - curve[1]) * graphSize}, ${
			curve[2] * graphSize
		} ${(1 - curve[3]) * graphSize}, ${graphSize} 0`
	);

	function setCurve(nextCurve: RevealCurve | undefined) {
		media[curveKey] = nextCurve;
		onplay();
	}

	function updateCurveValue(index: number, value: number) {
		const nextCurve = [...curve] as RevealCurve;
		nextCurve[index] = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
		setCurve(nextCurve);
	}

	function setHandleFromPointer(event: PointerEvent, handle: 0 | 1) {
		const rect = graphElement?.getBoundingClientRect();
		if (!rect) {
			return;
		}
		if (rect.width <= 0 || rect.height <= 0) {
			return;
		}
		const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
		const y = Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / rect.height));
		const baseIndex = handle === 0 ? 0 : 2;
		const nextCurve = [...curve] as RevealCurve;
		nextCurve[baseIndex] = x;
		nextCurve[baseIndex + 1] = y;
		setCurve(nextCurve);
	}

	function startDrag(event: PointerEvent, handle: 0 | 1) {
		activeHandle = handle;
		try {
			graphElement?.setPointerCapture(event.pointerId);
		} catch {
			// Pointer capture can fail in synthetic test environments.
		}
		setHandleFromPointer(event, handle);
	}

	function dragHandle(event: PointerEvent) {
		if (activeHandle === null) {
			return;
		}
		setHandleFromPointer(event, activeHandle);
	}

	function stopDrag() {
		activeHandle = null;
	}

	function nudgeHandle(event: KeyboardEvent, handle: 0 | 1) {
		const step = event.shiftKey ? 0.1 : 0.01;
		let deltaX = 0;
		let deltaY = 0;
		if (event.key === 'ArrowLeft') {
			deltaX = -step;
		} else if (event.key === 'ArrowRight') {
			deltaX = step;
		} else if (event.key === 'ArrowDown') {
			deltaY = -step;
		} else if (event.key === 'ArrowUp') {
			deltaY = step;
		} else {
			return;
		}
		event.preventDefault();
		const baseIndex = handle === 0 ? 0 : 2;
		const nextCurve = [...curve] as RevealCurve;
		nextCurve[baseIndex] = Math.min(1, Math.max(0, nextCurve[baseIndex] + deltaX));
		nextCurve[baseIndex + 1] = Math.min(1, Math.max(0, nextCurve[baseIndex + 1] + deltaY));
		setCurve(nextCurve);
	}

	function resetCurve() {
		setCurve(undefined);
	}
</script>

<div class="curve">
	<svg
		viewBox="-6 -6 112 112"
		role="group"
		aria-label={label}
		bind:this={graphElement}
		onpointermove={dragHandle}
		onpointerup={stopDrag}
		onpointercancel={stopDrag}
	>
		<path class="grid" d="M 0 100 L 100 0 M 50 0 V 100 M 0 50 H 100" />
		<path class="line" d={curvePath} />
		<line x1="0" y1="100" x2={curve[0] * graphSize} y2={(1 - curve[1]) * graphSize} />
		<line x1="100" y1="0" x2={curve[2] * graphSize} y2={(1 - curve[3]) * graphSize} />
		<circle
			cx={curve[0] * graphSize}
			cy={(1 - curve[1]) * graphSize}
			r="5"
			class="handle"
			role="slider"
			tabindex="0"
			aria-label={$messages.editor.curvePoint(label, 1)}
			aria-valuemin="0"
			aria-valuemax="1"
			aria-valuenow={curve[0]}
			onpointerdown={(event) => startDrag(event, 0)}
			onkeydown={(event) => nudgeHandle(event, 0)}
		/>
		<circle
			cx={curve[2] * graphSize}
			cy={(1 - curve[3]) * graphSize}
			r="5"
			class="handle"
			role="slider"
			tabindex="0"
			aria-label={$messages.editor.curvePoint(label, 2)}
			aria-valuemin="0"
			aria-valuemax="1"
			aria-valuenow={curve[2]}
			onpointerdown={(event) => startDrag(event, 1)}
			onkeydown={(event) => nudgeHandle(event, 1)}
		/>
	</svg>
	<div class="numbers">
		<b>{label}</b>
		<div class="actions">
			<button class="ed-btn ghost small" type="button" onclick={onplay}>
				<iconify-icon icon="fluent:play-16-filled"></iconify-icon>
				{$messages.hostPhone.play}
			</button>
			<button class="ed-btn ghost small" type="button" onclick={resetCurve}>
				<iconify-icon icon="fluent:arrow-counterclockwise-16-filled"></iconify-icon>
				{$messages.editor.reset}
			</button>
		</div>
		{#each DEFAULT_REVEAL_CURVE as _, index (index)}
			<NumberField
				label={['X1', 'Y1', 'X2', 'Y2'][index]}
				min={0}
				max={1}
				step={0.01}
				value={Number(curve[index].toFixed(2))}
				oninput={(value) => updateCurveValue(index, value ?? 0)}
			/>
		{/each}
	</div>
</div>

<style>
	.curve {
		display: grid;
		align-items: start;
		gap: 14px;
		grid-template-columns: 150px minmax(0, 1fr);
	}
	svg {
		width: 100%;
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
		touch-action: none;
	}
	path,
	line {
		fill: none;
		stroke: var(--ed-edge);
	}
	.line {
		stroke: var(--party-primary-ink);
		stroke-width: 3;
	}
	line {
		stroke: var(--party-subtle);
		stroke-width: 1.5;
	}
	.handle {
		cursor: grab;
		fill: var(--party-ink);
		stroke: var(--ed-field);
		stroke-width: 2;
	}
	.numbers {
		display: grid;
		align-items: center;
		gap: 6px 8px;
		grid-template-columns: 1fr 1fr;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: end;
	}
	b {
		font-weight: 600;
	}
	@media (max-width: 480px) {
		.curve {
			grid-template-columns: 120px minmax(0, 1fr);
		}
	}
</style>
