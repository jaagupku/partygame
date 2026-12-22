<script lang="ts">
	import 'iconify-icon';
	import MapPointEditor from '#lib/components/MapPointEditor.svelte';
	import { messages } from '#lib/i18n.js';
	import { DEFAULT_MAP_CONFIG, getMapDistanceAnswer } from './helpers';
	import { setMapAnswer } from './step-edits';

	let { step }: { step: StepDefinition } = $props();

	/** The view on screen, once it differs from the area players are locked to. */
	let unlockedView = $state.raw<MapInputConfig | null>(null);
	let showPlayerMap = $state(false);

	const config = $derived(step.player_input.map ?? DEFAULT_MAP_CONFIG);
	const answer = $derived(getMapDistanceAnswer(step));
	const scored = $derived(step.evaluation.type_ === 'map_distance' && answer !== null);

	function lockView() {
		if (!unlockedView) return;
		step.player_input.map = { ...unlockedView, base_layer: config.base_layer };
		unlockedView = null;
	}

	const showHeld = () => (showPlayerMap = true);
	const showNormal = () => (showPlayerMap = false);
</script>

<MapPointEditor
	mode="author"
	mapConfig={config}
	baseLayer={showPlayerMap ? (config.base_layer ?? 'osm') : 'osm'}
	correctPoint={scored ? answer?.correct_point : null}
	selectionBounds={config.bounds}
	scoringAnswer={scored ? (answer ?? undefined) : undefined}
	heightClass="h-[20rem]"
	onPointChange={(point) => {
		if (scored && answer) setMapAnswer(step, { ...answer, correct_point: point });
	}}
	onViewportChange={(view) => (unlockedView = view)}
	onBoundsChange={(next) => {
		step.player_input.map = next;
		unlockedView = null;
	}}
	onScoringAnswerChange={(next) => setMapAnswer(step, next)}
/>
<div class="ed-line">
	<button type="button" class="ed-btn" disabled={!unlockedView} onclick={lockView}>
		<iconify-icon icon="fluent:lock-closed-16-regular"></iconify-icon>
		{$messages.editor.lockView}
	</button>
	<span class={['ed-note', { caution: unlockedView }]}>
		{#if unlockedView}{$messages.editor.areaNotLocked}
		{:else}
			<iconify-icon icon="fluent:checkmark-16-filled"></iconify-icon>
			{$messages.editor.areaLocked}
		{/if}
	</span>
	<button
		type="button"
		class="ed-btn ghost hold"
		aria-pressed={showPlayerMap}
		onpointerdown={showHeld}
		onpointerup={showNormal}
		onpointerleave={showNormal}
		onblur={showNormal}
		onkeydown={(event) => {
			if (event.key === ' ' || event.key === 'Enter') showHeld();
		}}
		onkeyup={showNormal}
	>
		<iconify-icon icon="fluent:eye-16-regular"></iconify-icon>
		{$messages.editor.holdForPlayerMap}
	</button>
</div>

<style>
	.hold {
		margin-left: auto;
		touch-action: none;
		user-select: none;
	}
	.ed-note:not(.caution) {
		color: var(--party-subtle);
	}
</style>
