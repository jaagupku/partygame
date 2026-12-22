<script lang="ts">
	import PlayerInputPanel from '#lib/components/controller/PlayerInputPanel.svelte';
	import ReactionBar from '#lib/components/controller/ReactionBar.svelte';
	import PhoneFrame from '#lib/components/phone/PhoneFrame.svelte';
	import { messages } from '#lib/i18n.js';
	import { previewPlayers } from './preview-players';

	let { step }: { step: RuntimeStepState } = $props();

	/** An ordinary phone, shrunk as one piece like the TV beside it. */
	const WIDTH = 390;
	const HEIGHT = 760;
	const player = $derived($messages && previewPlayers()[0]);
	let width = $state(0);
	let height = $state(0);
	const scale = $derived(Math.min(width / WIDTH, height / HEIGHT, 1));

	function noop() {}
</script>

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
	<div class="device" style:width={`${WIDTH * scale}px`} style:height={`${HEIGHT * scale}px`}>
		<div
			class="phone"
			style:width={`${WIDTH}px`}
			style:height={`${HEIGHT}px`}
			style:--phone-height={`${HEIGHT}px`}
			style:transform={`scale(${scale})`}
		>
			<PhoneFrame {player} place={3} score={740} timer={step.timer}>
				<PlayerInputPanel
					activeStep={step}
					baseInputDisabled={false}
					buzzerActive={true}
					canContinueHostlessInfoSlide={step.input_kind === 'none'}
					disabledBuzzerPlayerIds={[]}
					displayPhase="question_active"
					drawingItems={[]}
					hasSubmitted={false}
					playerId={player.id}
					mode="preview"
					onContinueInfoSlide={noop}
					onSubmitAnswer={noop}
					onSubmitDrawingVote={noop}
				/>
				{#snippet corner()}<ReactionBar connected onReact={noop} />{/snippet}
			</PhoneFrame>
		</div>
	</div>
</div>

<style>
	.room {
		display: grid;
		width: 100%;
		min-height: 0;
		flex: 1;
		justify-items: center;
	}
	.device {
		overflow: hidden;
		border-radius: 24px;
		background: var(--party-bg-a);
		box-shadow: 0 0 0 1px var(--ed-edge);
		color: var(--party-ink);
	}
	.phone {
		transform-origin: 0 0;
	}
</style>
