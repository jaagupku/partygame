<script lang="ts">
	import MapPointEditor, { type MapGuessMarker } from '#lib/components/MapPointEditor.svelte';
	import StepBodyMarkdown from '#lib/components/markdown/StepBodyMarkdown.svelte';
	import { messages } from '#lib/i18n.js';
	import { onDestroy } from 'svelte';
	import RevealNote from './RevealNote.svelte';
	import TvTitle from './TvTitle.svelte';

	let {
		step,
		kicker = '',
		reveal = false,
		hasNote = false,
		note = '',
		answer = null,
		markers = []
	}: {
		step: RuntimeStepState;
		kicker?: string;
		reveal?: boolean;
		/** A long title leaves room for the note from the start. */
		hasNote?: boolean;
		note?: string;
		answer?: MapDistanceAnswer | null;
		markers?: MapGuessMarker[];
	} = $props();

	// One map for the question and the reveal: the pins drop on it a moment after it is relabelled.
	let pinsVisible = $state(false);
	let timer: number | undefined;
	$effect(() => {
		clearTimeout(timer);
		pinsVisible = false;
		if (reveal) timer = window.setTimeout(() => (pinsVisible = true), 1000);
	});
	onDestroy(() => clearTimeout(timer));
	/** Before the reveal the only pin is one the host chose to show. */
	const pins = $derived(pinsVisible || (!reveal && markers.length > 0));
</script>

<div class="board">
	<div class="map">
		<MapPointEditor
			mode="reveal"
			mapConfig={step.map}
			baseLayer={reveal ? 'osm' : undefined}
			correctPoint={reveal ? (answer?.correct_point ?? null) : null}
			scoringAnswer={pinsVisible ? answer : null}
			guessMarkers={markers}
			showCorrect={pinsVisible}
			showGuesses={pins}
			showLines={pinsVisible}
			fitRevealToGuesses={pinsVisible}
			guessLabelMode="hover"
			showBounds={false}
			showRadiusLabels={false}
			resetViewKey={step.id}
			heightClass="h-full"
		/>
	</div>
	<div class="text">
		<TvTitle
			title={step.title}
			{kicker}
			width={560}
			lines={hasNote ? 5 : 7}
			sizes={[64, 56, 48, 42, 36, 32]}
		/>
		{#if step.body}<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>{/if}
		{#if !reveal}
			<div class="hint">
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
					<circle cx="12" cy="10" r="2.5" />
				</svg>
				<p>{$messages.tv.dropPin}</p>
			</div>
		{:else if note}
			<div class="note"><RevealNote text={note} width={550} lines={8} /></div>
		{/if}
	</div>
</div>

<style>
	.board {
		display: flex;
		min-height: 0;
		flex: 1;
		gap: 40px;
	}
	.map {
		width: 1180px;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 32px;
	}
	.map :global(.map-shell) {
		height: 100%;
		border: 0;
		border-radius: inherit;
	}
	/* Pins and labels read from the couch. */
	.map :global(.map-guess-marker) {
		transform: scale(1.35);
	}
	.map :global(.map-point-marker) {
		border: 6px solid var(--party-tile-ink);
		background: var(--party-media-highlight);
		transform: scale(1.35);
	}
	.map :global(.leaflet-control-zoom) {
		display: none;
	}
	.map :global(.leaflet-tooltip) {
		font-size: 24px;
	}
	.text {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 28px;
	}
	.body {
		min-height: 0;
		overflow: hidden;
		color: var(--party-subtle);
	}
	.note {
		flex-shrink: 0;
		margin-top: auto;
	}
	.hint {
		display: flex;
		margin-top: auto;
		align-items: center;
		gap: 20px;
		border-radius: 28px;
		background: var(--party-surface);
		padding: 32px;
		font-size: 34px;
		font-weight: 700;
		line-height: 1.2;
	}
	svg {
		width: 56px;
		height: 56px;
		flex-shrink: 0;
		fill: none;
		stroke: var(--party-primary-ink);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2;
	}
</style>
