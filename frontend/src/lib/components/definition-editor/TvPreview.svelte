<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import StepScreen from '#lib/components/tv/StepScreen.svelte';
	import GameStage from '#lib/stage/GameStage.svelte';

	import { previewPlayers } from './preview-players';

	let { step, round }: { step: RuntimeStepState; round?: RuntimeRoundState } = $props();

	const players = $derived($messages && previewPlayers());
</script>

<div class="screen">
	<GameStage embedded>
		<StepScreen
			{step}
			{players}
			submittedIds={players.slice(0, 4).map((player) => player.id)}
			{round}
			buzzerActive
		/>
	</GameStage>
</div>

<style>
	.screen {
		width: 100%;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 10px;
		background: var(--party-bg-a);
		aspect-ratio: 16 / 9;
		box-shadow: 0 0 0 1px var(--ed-edge);
		color: var(--party-ink);
	}
</style>
