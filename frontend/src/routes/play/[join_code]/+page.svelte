<script lang="ts">
	import DrawingPlayer from '#lib/components/drawing/DrawingPlayer.svelte';
	import DrawingStage from '#lib/components/drawing/DrawingStage.svelte';
	import TimerTopBar from '#lib/components/controller/TimerTopBar.svelte';
	import ContinueGame from '#lib/components/setup/ContinueGame.svelte';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { createControllerStore } from '#lib/controller-store.js';
	import HostControlsPanel from '#lib/components/controller/HostControlsPanel.svelte';
	import HostReviewQueue from '#lib/components/controller/HostReviewQueue.svelte';
	import QuestionCard from '#lib/components/QuestionCard.svelte';
	import GameConnectionStatus from '#lib/components/GameConnectionStatus.svelte';
	import PlayerInputPanel from '#lib/components/controller/PlayerInputPanel.svelte';
	import ReactionBar from '#lib/components/controller/ReactionBar.svelte';
	import FinaleControllerCard from '#lib/components/endgame/FinaleControllerCard.svelte';
	import { createLocalStorageStore } from '#lib/local-storage-store.js';
	import { connectionLabel, messages, onOffLabel, pageTitle } from '#lib/i18n.js';
	import type { ReactionEmoji } from '#lib/reactions.js';
	import { createReconnectingWebSocket } from '#lib/reconnecting-websocket.js';
	import { onDestroy, onMount } from 'svelte';
	import { get, type Writable } from 'svelte/store';
	import { createPresentationSystem } from '#lib/presentation/system.js';
	import { selectPresentation } from '#lib/presentation/registry.js';
	import { presentationScope } from '#lib/presentation/scope.js';
	import AudioControls from '#lib/presentation/AudioControls.svelte';
	import PresentationDecoration from '#lib/presentation/PresentationDecoration.svelte';
	import { definitionThemeStyle } from '#lib/theme.js';

	const { data } = $props();
	const lobby = () => data.lobby;
	const SAFETY_RESYNC_INTERVAL_MS = 120_000;
	const RESYNC_RETRY_MS = 3_000;

	const player: Writable<Player | null> = createLocalStorageStore('playerData', null);
	if ($player === null) {
		goto('/play');
	}

	const controller = createControllerStore(
		{
			id: $player?.id || '',
			runId: lobby().run_id ?? lobby().id,
			gameType: lobby().game_type,
			players: lobby().players,
			lastRevision: 0,
			theme: undefined,
			isHost: lobby().host_id === $player?.id,
			answerResult: 'none',
			submissionError: undefined,
			gameState: lobby().state,
			lobbyPhase: lobby().phase ?? 'waiting',
			currentStep: lobby().current_step ?? 0,
			hostEnabled: lobby().host_enabled,
			starterPlayerId: lobby().starter_id,
			activeItem: undefined,
			nextItem: undefined,
			nextHostAction: undefined,
			activeRound: undefined,
			activeStep: undefined,
			displayPhase: 'question_active',
			reviewStepIndex: undefined,
			reviewingHistory: false,
			canReviewPrevious: false,
			canReviewNext: false,
			scoreboardVisible: false,
			buzzerActive: false,
			buzzedPlayerId: undefined,
			disabledBuzzerPlayerIds: [],
			submittedPlayerIds: [],
			priceReadyPlayerIds: [],
			priceRevealRemainingSeconds: undefined,
			priceRevealSpeed: 1,
			priceRevealReceivedAt: 0,
			hasSubmitted: false,
			submissionCount: 0,
			pendingReviewCount: 0,
			drawingItems: [],
			ownDrawingId: undefined,
			drawingVotedPlayerIds: [],
			drawingVoteCount: 0,
			revealedSubmission: undefined,
			revealedAnswer: undefined,
			hostAnswer: undefined,
			submissions: [],
			endGame: undefined,
			lastReaction: undefined
		},
		onKick
	);
	const soundSystem = createPresentationSystem('controller');

	const presentation = $derived(selectPresentation($controller));
	let isConnected = $state(false);
	let customScore = $state(0);
	let socket: ReturnType<typeof createReconnectingWebSocket> | null = null;
	let resyncPending = $state(false);
	let resyncIntervalId: number | null = null;
	let resyncRetryTimeoutId: number | null = null;
	let finaleAutoplayIntervalId: number | null = null;
	let reviewStepId = $state<string | undefined>(undefined);
	let pendingReviewedPlayerIds = $state<string[]>([]);
	let playerInputPanel = $state<{ autosubmitDraft: (stepId: string) => boolean } | null>(null);

	const playerMap = $derived(new Map($controller.players.map((entry) => [entry.id, entry])));
	const basePlayerInputDisabled = $derived(
		!$controller.isHost &&
			($controller.lobbyPhase !== 'question_active' ||
				!$controller.activeStep?.input_enabled ||
				($controller.hasSubmitted &&
					$controller.displayPhase !== 'drawing_vote' &&
					!($controller.activeStep?.price_mode || $controller.activeStep?.calorie_mode) &&
					$controller.activeStep?.input_kind !== 'radio'))
	);
	const submittedPlayerNames = $derived(
		$controller.submittedPlayerIds
			.map((playerId) => playerMap.get(playerId)?.name ?? playerId)
			.filter(Boolean)
	);
	const pendingSubmissionPlayerNames = $derived(
		$controller.activeStep?.input_kind &&
			!['none', 'buzzer'].includes($controller.activeStep.input_kind)
			? $controller.players
					.filter(
						(entry) =>
							entry.id !== $controller.id && !$controller.submittedPlayerIds.includes(entry.id)
					)
					.map((entry) => entry.name)
			: []
	);
	const currentPlayerStanding = $derived.by(() => {
		const currentPlayer = playerMap.get($controller.id);
		if (!currentPlayer) {
			return undefined;
		}
		const rankedPlayers = $controller.players
			.filter((entry) => !entry.isHost)
			.toSorted(
				(a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
			);
		let lastScore: number | undefined;
		let lastPlace = 0;
		for (const [index, entry] of rankedPlayers.entries()) {
			if (entry.score !== lastScore) {
				lastPlace = index + 1;
				lastScore = entry.score;
			}
			if (entry.id === currentPlayer.id) {
				return {
					score: entry.score,
					place: lastPlace
				};
			}
		}
		return {
			score: currentPlayer.score,
			place: rankedPlayers.length + 1
		};
	});
	const gameFinished = $derived(
		$controller.lobbyPhase === 'finished' || Boolean($controller.endGame)
	);
	const canStartHostlessGame = $derived(
		!$controller.hostEnabled && $controller.starterPlayerId === $controller.id
	);
	const canContinueHostlessInfoSlide = $derived(
		canStartHostlessGame &&
			$controller.activeStep?.input_kind === 'none' &&
			$controller.activeStep?.evaluation_type === 'none' &&
			$controller.lobbyPhase === 'question_active'
	);
	const canSendReactions = $derived($controller.gameState !== 'waiting_for_players');
	$effect(() => {
		const stepId = $controller.activeStep?.id;
		if (stepId !== reviewStepId) {
			reviewStepId = stepId;
			pendingReviewedPlayerIds = [];
		}
	});

	$effect(() => {
		const reviewedIds = new Set(
			$controller.submissions
				.filter((submission) => submission.reviewed)
				.map((submission) => submission.player_id)
		);
		const remainingPending = pendingReviewedPlayerIds.filter(
			(playerId) => !reviewedIds.has(playerId)
		);
		if (remainingPending.length !== pendingReviewedPlayerIds.length) {
			pendingReviewedPlayerIds = remainingPending;
		}
	});

	$effect(() => {
		if (finaleAutoplayIntervalId !== null) {
			clearInterval(finaleAutoplayIntervalId);
			finaleAutoplayIntervalId = null;
		}
		if (
			!browser ||
			!$controller.isHost ||
			!$controller.endGame?.revealed ||
			!$controller.endGame.autoplay_enabled ||
			$controller.endGame.sequence_stage === 'scoreboard'
		) {
			return;
		}
		finaleAutoplayIntervalId = window.setInterval(() => {
			sendAction({ type_: 'advance_end_game_stage' });
		}, 4500);
		return () => {
			if (finaleAutoplayIntervalId !== null) {
				clearInterval(finaleAutoplayIntervalId);
				finaleAutoplayIntervalId = null;
			}
		};
	});

	// Lobby changes may be the only update before a long answer countdown.
	$effect(() => {
		if (!isConnected || !($controller.gameState === 'waiting_for_players')) return;
		const interval = window.setInterval(requestResync, RESYNC_RETRY_MS);
		return () => clearInterval(interval);
	});

	onMount(() => {
		if (!browser || !$player?.game_id || !$player?.id) {
			return;
		}
		soundSystem.syncState(get(controller), { baseline: true });
		soundSystem.start(() => get(controller));
		const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
		socket = createReconnectingWebSocket(
			`${protocol}://${window.location.host}/api/v1/game/${$player.game_id}/controller/${$player.id}`,
			{
				onMessage: (data) => {
					const message = JSON.parse(data) as { type_: string };
					if (message.type_ === 'collect_player_drafts') {
						autosubmitPlayerDraft(message as CollectPlayerDraftsEvent);
						return;
					}
					const resyncSnapshot =
						message.type_ === 'runtime_snapshot' &&
						resyncPending &&
						$controller.gameState !== 'waiting_for_players';
					const result = controller.onMessage(data);
					soundSystem.handleEvent(message, get(controller));
					soundSystem.syncState(get(controller), { suppressCues: resyncSnapshot });
					if (result === 'resync_required') {
						requestResync();
					} else if (result === 'snapshot_applied') {
						clearResyncPending();
					}
				},
				onStatusChange: (connected) => {
					isConnected = connected;
					soundSystem.setConnected(connected);
					if (!connected) {
						clearResyncPending();
					}
				}
			}
		);
		resyncIntervalId = window.setInterval(() => {
			if (isConnected) {
				requestResync();
			}
		}, SAFETY_RESYNC_INTERVAL_MS);
		return () => {
			if (resyncIntervalId !== null) {
				clearInterval(resyncIntervalId);
				resyncIntervalId = null;
			}
			if (resyncRetryTimeoutId !== null) {
				clearTimeout(resyncRetryTimeoutId);
				resyncRetryTimeoutId = null;
			}
			if (finaleAutoplayIntervalId !== null) {
				clearInterval(finaleAutoplayIntervalId);
				finaleAutoplayIntervalId = null;
			}
			soundSystem.dispose();
			socket?.close();
			socket = null;
		};
	});

	onDestroy(() => {
		if (resyncIntervalId !== null) {
			clearInterval(resyncIntervalId);
			resyncIntervalId = null;
		}
		if (resyncRetryTimeoutId !== null) {
			clearTimeout(resyncRetryTimeoutId);
			resyncRetryTimeoutId = null;
		}
		if (finaleAutoplayIntervalId !== null) {
			clearInterval(finaleAutoplayIntervalId);
			finaleAutoplayIntervalId = null;
		}
		soundSystem.dispose();
		socket?.close();
		socket = null;
	});

	function sendAction(msg: Record<string, unknown>) {
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				...msg,
				player_id: $controller.id
			})
		);
	}

	function togglePriceReady() {
		const step = $controller.activeStep;
		if (
			!isConnected ||
			$controller.hostEnabled ||
			$controller.lobbyPhase !== 'step_complete' ||
			$controller.displayPhase !== 'answer_reveal' ||
			!(step?.price_mode || step?.calorie_mode)
		)
			return;
		sendAction({
			type_: 'price_reveal_ready',
			step_id: step.id,
			ready: !$controller.priceReadyPlayerIds.includes($controller.id)
		});
	}

	function requestResync() {
		if (resyncPending) {
			return;
		}
		const sent = socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				type_: 'resync_request',
				last_revision: $controller.lastRevision
			})
		);
		if (sent) {
			resyncPending = true;
			if (resyncRetryTimeoutId !== null) {
				clearTimeout(resyncRetryTimeoutId);
			}
			resyncRetryTimeoutId = window.setTimeout(() => {
				resyncPending = false;
				resyncRetryTimeoutId = null;
				if (isConnected) {
					requestResync();
				}
			}, RESYNC_RETRY_MS);
		}
	}

	function clearResyncPending() {
		resyncPending = false;
		if (resyncRetryTimeoutId !== null) {
			clearTimeout(resyncRetryTimeoutId);
			resyncRetryTimeoutId = null;
		}
	}

	function sendReaction(reaction: ReactionEmoji) {
		sendAction({ type_: 'player_reaction', reaction });
	}

	function startGame() {
		sendAction({ type_: 'start_game' });
	}

	function nextStep() {
		if ($controller.reviewingHistory) {
			sendAction({ type_: 'show_next_reveal' });
			return;
		}
		if ($controller.displayPhase === 'answer_reveal') {
			sendAction({ type_: 'step_advanced' });
			return;
		}
		if ($controller.lobbyPhase === 'question_active') {
			sendAction({ type_: 'close_step' });
			return;
		}
		sendAction({ type_: 'show_answer_reveal' });
	}

	function previousStep() {
		if (
			!$controller.canReviewPrevious ||
			(!$controller.reviewingHistory && $controller.displayPhase !== 'answer_reveal')
		) {
			return;
		}
		sendAction({ type_: 'show_previous_reveal' });
	}

	function resetStep() {
		sendAction({ type_: 'reset_step' });
	}

	function toggleScoreboardVisibility() {
		sendAction({
			type_: 'scoreboard_visibility',
			visible: !$controller.scoreboardVisible
		});
	}

	function toggleMediaPlayback() {
		if (
			$controller.activeStep?.media?.type_ !== 'audio' &&
			$controller.activeStep?.media?.type_ !== 'video'
		) {
			return;
		}
		sendAction({
			type_: 'media_playback',
			paused: !$controller.activeStep.media.paused
		});
	}

	function restartMedia() {
		if (
			$controller.activeStep?.media?.type_ !== 'audio' &&
			$controller.activeStep?.media?.type_ !== 'video'
		) {
			return;
		}
		sendAction({
			type_: 'media_playback',
			paused: false,
			restart: true
		});
	}

	function setMediaVolume(volume: number) {
		if (
			$controller.activeStep?.media?.type_ !== 'audio' &&
			$controller.activeStep?.media?.type_ !== 'video'
		) {
			return;
		}
		sendAction({
			type_: 'media_playback',
			volume
		});
	}

	function evaluateStep() {
		sendAction({ type_: 'scores_updated' });
	}

	function toggleBuzzerState() {
		sendAction({ type_: 'buzzer_state', active: !$controller.buzzerActive });
	}

	function revealEndGame() {
		sendAction({ type_: 'reveal_end_game' });
	}

	function advanceEndGameStage() {
		sendAction({ type_: 'advance_end_game_stage' });
	}

	function toggleEndGameAutoplay() {
		sendAction({
			type_: 'toggle_end_game_autoplay',
			enabled: !$controller.endGame?.autoplay_enabled
		});
	}

	function reviewSubmission(playerId: string, accepted: boolean, pointsOverride?: number) {
		if (!pendingReviewedPlayerIds.includes(playerId)) {
			pendingReviewedPlayerIds = [...pendingReviewedPlayerIds, playerId];
		}
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				type_: 'review_submission',
				player_id: playerId,
				accepted,
				points_override: pointsOverride
			})
		);
	}

	function revealSubmission(playerId?: string) {
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				type_: 'revealed_submission',
				player_id: playerId
			})
		);
	}

	function adjustScore(playerId: string, amount: number, useSet = false) {
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				type_: 'update_score',
				player_id: playerId,
				add_score: useSet ? 0 : amount,
				set_score: useSet ? amount : undefined
			})
		);
	}

	function submitAnswer(value: unknown) {
		sendAction({
			type_: 'player_input_submitted',
			value
		});
	}

	function submitDrawingVote(drawingId: string) {
		sendAction({
			type_: 'drawing_vote_submitted',
			drawing_id: drawingId
		});
	}

	function autosubmitPlayerDraft(event: CollectPlayerDraftsEvent) {
		if ($controller.isHost || $controller.hasSubmitted || !$controller.activeStep?.input_enabled) {
			return;
		}
		if ($controller.activeStep.id !== event.step_id) {
			return;
		}
		playerInputPanel?.autosubmitDraft(event.step_id);
	}

	function isSubmissionReviewed(playerId: string) {
		return (
			pendingReviewedPlayerIds.includes(playerId) ||
			$controller.submissions.some(
				(submission) => submission.player_id === playerId && submission.reviewed
			)
		);
	}

	function onKick() {
		try {
			const playerDataByJoinCode = JSON.parse(
				localStorage.getItem('playerDataByJoinCode') ?? '{}'
			) as Record<string, Player>;
			delete playerDataByJoinCode[lobby().join_code];
			localStorage.setItem('playerDataByJoinCode', JSON.stringify(playerDataByJoinCode));
		} catch {
			localStorage.removeItem('playerDataByJoinCode');
		}
		localStorage.removeItem('playerData');
		socket?.close();
		socket = null;
		goto('/');
	}
</script>

<svelte:head>
	<title
		>{pageTitle(
			$controller.isHost
				? $messages.gameplay.hostControllerTitle
				: $messages.gameplay.playerControllerTitle
		)}</title
	>
</svelte:head>

<div
	style="display: contents"
	use:presentationScope={{
		gameType: presentation.gameType,
		variant: presentation.variant,
		screen: true
	}}
></div>
{#if presentation.profile}
	{#if $controller.gameState === 'waiting_for_players'}
		<AudioControls system={soundSystem} phone />
	{/if}
	<PresentationDecoration
		gameType={presentation.gameType}
		variant={presentation.variant}
		surface="controller"
	/>
{/if}

{#if !$controller.isHost && !gameFinished && $controller.lobbyPhase === 'question_active' && $controller.displayPhase !== 'answer_reveal' && $controller.activeStep}
	<TimerTopBar timer={$controller.activeStep.timer} />
{/if}

{#if gameFinished && ($controller.isHost || canStartHostlessGame)}
	{#key $controller.runId}<ContinueGame lobbyId={lobby().id} onprepared={requestResync} />{/key}
{/if}

<GameConnectionStatus
	connected={isConnected}
	connectionLabel={connectionLabel(isConnected)}
	showInline={false}
	showDisconnectedChip={true}
/>

{#if !$controller.isHost && $controller.answerResult !== 'none'}
	<div
		class={`answer-result-border answer-result-border-${$controller.answerResult}`}
		aria-hidden="true"
	></div>
	<div
		class={`answer-result-toast answer-result-toast-${$controller.answerResult} ${
			$controller.answerResult === 'correct' ? 'theme-soft-correct' : ''
		}`}
		role="status"
	>
		{$controller.answerResult === 'correct'
			? $messages.gameplay.answerMarkedCorrect
			: $messages.gameplay.answerMarkedWrong}
	</div>
{/if}

{#if $controller.scoreboardVisible && !$controller.endGame?.revealed && !$controller.isHost}
	<p class="scoreboard-visible-chip" role="status">
		{$messages.gameplay.scoreboardShowingOnMainScreen}
	</p>
{/if}

{#if $controller.gameState === 'waiting_for_players'}
	<div
		class="card mt-0 text-center"
		style={presentation.profile ? undefined : definitionThemeStyle($controller.theme)}
	>
		<p class="text-xl font-bold">{$messages.gameplay.waitingForGameStart}</p>
		{#if $controller.drawingGame}<p>{$messages.drawingMashup.minimum}</p>{/if}
		{#if $controller.isHost}
			<p class="mt-2 text-lg">{$messages.gameplay.youAreHostController}</p>
			<button
				type="button"
				class="btn btn-primary mt-4 text-3xl"
				disabled={$controller.drawingGame !== undefined &&
					$controller.players.filter((p) => p.status === 'connected').length < 3}
				onclick={startGame}
			>
				{$messages.gameplay.startGame}
			</button>
		{:else if canStartHostlessGame}
			<p class="mt-2 text-lg">{$messages.gameplay.youCanStartAsFirstPlayer}</p>
			<button
				type="button"
				class="btn btn-primary mt-4 text-3xl"
				disabled={$controller.drawingGame !== undefined &&
					$controller.players.filter((p) => p.status === 'connected').length < 3}
				onclick={startGame}
			>
				{$messages.gameplay.startGame}
			</button>
		{/if}
	</div>
{:else}
	<div
		class={`controller-stack ${$controller.isHost ? 'controller-stack-host' : 'controller-stack-player'}`}
		style={presentation.profile ? undefined : definitionThemeStyle($controller.theme)}
	>
		<!-- While drawing, the canvas needs the room more than the standings do. -->
		{#if !$controller.isHost && !$controller.endGame?.revealed && currentPlayerStanding && !($controller.drawingGame?.is_participant && $controller.drawingGame.phase === 'drawing')}
			<section class="controller-score-card card grid grid-cols-2 gap-2 p-2">
				<div class="theme-surface-muted rounded-lg border px-2 py-1.5 text-center">
					<p class="theme-text-muted text-[0.65rem] font-black uppercase tracking-[0.12em]">
						{$messages.common.score}
					</p>
					<p class="theme-text text-2xl font-black leading-none">
						{currentPlayerStanding.score}
					</p>
					<p class="theme-text-muted text-[0.65rem] font-bold">
						{$messages.common.pointsWord}
					</p>
				</div>
				<div class="theme-surface-muted rounded-lg border px-2 py-1.5 text-center">
					<p class="theme-text-muted text-[0.65rem] font-black uppercase tracking-[0.12em]">
						{$messages.gameplay.currentPlace}
					</p>
					<p class="theme-text text-2xl font-black leading-none">
						#{currentPlayerStanding.place}
					</p>
					<p class="theme-text-muted text-[0.65rem] font-bold">
						{$messages.finale.place(currentPlayerStanding.place)}
					</p>
				</div>
			</section>
		{/if}

		{#if $controller.endGame?.revealed}
			<FinaleControllerCard
				gameType={presentation.gameType}
				endGame={$controller.endGame}
				playerId={$controller.id}
			/>

			{#if $controller.isHost}
				<section class="card stack-md">
					<h2 class="label-title text-2xl">{$messages.gameplay.finaleControls}</h2>
					<p class="theme-text-muted text-sm">
						{$messages.gameplay.stage}: {$messages.finale.stageLabel(
							$controller.endGame.sequence_stage
						)} · {$messages.gameplay.autoplay}:
						{onOffLabel($controller.endGame.autoplay_enabled)}
					</p>
					<div class="flex flex-wrap gap-3">
						<button type="button" class="btn btn-ghost" onclick={revealEndGame}>
							{$messages.gameplay.resetToPodium}
						</button>
						<button
							type="button"
							class="btn btn-primary"
							onclick={advanceEndGameStage}
							disabled={$controller.endGame.sequence_stage === 'scoreboard'}
						>
							{$messages.gameplay.nextFinaleStage}
						</button>
						<button type="button" class="btn btn-ghost" onclick={toggleEndGameAutoplay}>
							{$controller.endGame.autoplay_enabled
								? $messages.gameplay.disableAutoplay
								: $messages.gameplay.enableAutoplay}
						</button>
					</div>
				</section>
			{/if}
		{:else if $controller.drawingGame && $controller.drawingGame.is_participant}
			<DrawingPlayer
				view={$controller.drawingGame}
				ack={$controller.drawingAck}
				runId={$controller.runId ?? lobby().id}
				playerId={$controller.id}
				organizer={canStartHostlessGame}
				connected={isConnected}
				send={sendAction}
			/>
		{:else if $controller.drawingGame}
			<DrawingStage view={$controller.drawingGame} />
		{:else if !gameFinished && !$controller.isHost}
			<div
				class={`controller-player-input controller-player-input-${$controller.activeStep?.input_kind ?? 'none'}`}
			>
				<PlayerInputPanel
					bind:this={playerInputPanel}
					activeStep={$controller.activeStep}
					baseInputDisabled={basePlayerInputDisabled}
					buzzerActive={$controller.buzzerActive}
					{canContinueHostlessInfoSlide}
					disabledBuzzerPlayerIds={$controller.disabledBuzzerPlayerIds}
					displayPhase={$controller.displayPhase}
					drawingItems={$controller.drawingItems}
					ownDrawingId={$controller.ownDrawingId}
					drawingVotedPlayerIds={$controller.drawingVotedPlayerIds}
					hasSubmitted={$controller.hasSubmitted}
					playerId={$controller.id}
					showPriceReady={!$controller.hostEnabled &&
						isConnected &&
						$controller.lobbyPhase === 'step_complete'}
					priceReady={$controller.priceReadyPlayerIds.includes($controller.id)}
					priceRevealRemainingSeconds={$controller.priceRevealRemainingSeconds}
					priceRevealSpeed={$controller.priceRevealSpeed}
					priceRevealReceivedAt={$controller.priceRevealReceivedAt}
					onTogglePriceReady={togglePriceReady}
					submissionError={$controller.submissionError}
					onContinueInfoSlide={nextStep}
					onSubmitAnswer={submitAnswer}
					onSubmitDrawingVote={submitDrawingVote}
				/>
			</div>
		{:else if gameFinished}
			<section class="card text-center">
				<p class="text-xl font-bold">{$messages.gameplay.gameComplete}</p>
				<p class="theme-text-muted mt-2">
					{$controller.isHost
						? $messages.gameplay.revealFinaleFromHost
						: $messages.gameplay.waitingForFinalResults}
				</p>
			</section>
		{/if}

		{#if $controller.isHost && !$controller.endGame?.revealed && gameFinished}
			<section class="card stack-md">
				<h2 class="label-title text-2xl">{$messages.gameplay.finaleControls}</h2>
				<p class="theme-text-muted text-sm">{$messages.gameplay.gameFinishedRevealEndScreen}</p>
				<div class="flex flex-wrap gap-3">
					<button type="button" class="btn btn-primary" onclick={revealEndGame}>
						{$messages.gameplay.revealFinale}
					</button>
					<button type="button" class="btn btn-ghost" onclick={toggleEndGameAutoplay}>
						{$controller.endGame?.autoplay_enabled
							? $messages.gameplay.disableAutoplay
							: $messages.gameplay.enableAutoplay}
					</button>
				</div>
			</section>
		{/if}

		{#if $controller.isHost && !gameFinished && !$controller.endGame?.revealed && $controller.activeItem?.type_ === 'round_intro'}
			<section class="card text-center">
				<p class="text-lg">{$messages.gameplay.noPhoneInput}</p>
			</section>
		{/if}

		{#if $controller.isHost && !gameFinished && !$controller.endGame?.revealed && $controller.activeItem?.type_ !== 'round_intro'}
			<HostControlsPanel
				activeStep={$controller.activeStep}
				buzzerActive={$controller.buzzerActive}
				disabledBuzzerPlayerIds={$controller.disabledBuzzerPlayerIds}
				displayPhase={$controller.displayPhase}
				hostEnabled={$controller.hostEnabled}
				lobbyPhase={$controller.lobbyPhase}
				nextHostAction={$controller.nextHostAction}
				pendingReviewCount={$controller.pendingReviewCount}
				{pendingSubmissionPlayerNames}
				reviewingHistory={$controller.reviewingHistory}
				canReviewPrevious={$controller.canReviewPrevious}
				scoreboardVisible={$controller.scoreboardVisible}
				submissionCount={$controller.submissionCount}
				{submittedPlayerNames}
				onEvaluateStep={evaluateStep}
				onNextStep={nextStep}
				onPreviousStep={previousStep}
				onResetStep={resetStep}
				onRestartMedia={restartMedia}
				onSetMediaVolume={setMediaVolume}
				onToggleBuzzer={toggleBuzzerState}
				onToggleMediaPlayback={toggleMediaPlayback}
				onToggleScoreboardVisibility={toggleScoreboardVisibility}
			/>

			{#if $controller.activeStep?.price_mode || $controller.activeStep?.calorie_mode}
				<QuestionCard
					step={$controller.activeStep}
					displayPhase={$controller.displayPhase}
					showCoach={false}
				/>
			{/if}

			{#if !['price_guessing', 'calorie_guessing'].includes(lobby().game_type ?? 'trivia')}
				{#if $controller.activeStep?.evaluation_type !== 'favorite_vote'}
					<HostReviewQueue
						activeStep={$controller.activeStep}
						buzzedPlayerId={$controller.buzzedPlayerId}
						{customScore}
						disabledBuzzerPlayerIds={$controller.disabledBuzzerPlayerIds}
						hostAnswer={$controller.hostAnswer}
						{playerMap}
						submissions={$controller.submissions}
						{isSubmissionReviewed}
						onRevealSubmission={revealSubmission}
						onReviewSubmission={reviewSubmission}
					/>
				{/if}

				<section class="card controller-compact-card controller-manual-score stack-md">
					<h2 class="label-title text-2xl">{$messages.gameplay.manualScore}</h2>
					<input class="input" type="number" bind:value={customScore} min="-500" max="500" />
					<div class="flex flex-wrap gap-2">
						{#each $controller.players.filter((entry) => entry.id !== $controller.id) as entry}
							<button
								type="button"
								class="btn btn-ghost"
								onclick={() => adjustScore(entry.id, customScore)}
							>
								{entry.name}
							</button>
						{/each}
					</div>
				</section>
			{/if}
		{/if}
	</div>
{/if}

{#if canSendReactions && !$controller.isHost}
	<ReactionBar connected={isConnected} onReact={sendReaction} />
{/if}

<style>
	.answer-result-border {
		position: fixed;
		inset: 0;
		z-index: 60;
		pointer-events: none;
		border: 10px solid transparent;
		border-radius: 1.5rem;
		animation: answer-result-pulse 420ms ease-out;
	}

	.answer-result-border-correct {
		border-color: rgba(34, 197, 94, 0.86);
		box-shadow:
			inset 0 0 32px rgba(34, 197, 94, 0.42),
			0 0 28px rgba(34, 197, 94, 0.34);
	}

	.answer-result-border-wrong {
		border-color: rgba(239, 68, 68, 0.86);
		box-shadow:
			inset 0 0 32px rgba(239, 68, 68, 0.4),
			0 0 28px rgba(239, 68, 68, 0.32);
	}

	.answer-result-toast {
		position: fixed;
		left: 50%;
		top: max(1rem, env(safe-area-inset-top));
		z-index: 61;
		width: min(calc(100vw - 2rem), 28rem);
		transform: translateX(-50%);
		border-radius: 1rem;
		padding: 0.9rem 1rem;
		text-align: center;
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1.15;
		box-shadow: 0 14px 30px rgba(15, 23, 42, 0.22);
		animation: answer-result-toast-in 220ms ease-out;
	}

	.answer-result-toast-correct {
		box-shadow: 0 14px 30px color-mix(in srgb, var(--party-success-strong), transparent 70%);
	}

	.answer-result-toast-wrong {
		border: 1px solid var(--party-soft-danger-border);
		background: var(--party-soft-danger-bg);
		color: var(--party-soft-danger-text);
	}

	.scoreboard-visible-chip {
		position: fixed;
		left: max(0.75rem, env(safe-area-inset-left));
		right: 6.75rem;
		bottom: max(0.75rem, env(safe-area-inset-bottom));
		z-index: 69;
		width: fit-content;
		max-width: calc(100vw - 8rem);
		border: 1px solid rgba(14, 165, 233, 0.24);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		padding: 0.45rem 0.7rem;
		color: rgb(51 65 85);
		font-size: 0.68rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1.1;
		text-transform: uppercase;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.14);
		backdrop-filter: blur(10px);
		pointer-events: none;
	}

	@keyframes answer-result-pulse {
		0% {
			opacity: 0;
			transform: scale(0.985);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes answer-result-toast-in {
		0% {
			opacity: 0;
			transform: translate(-50%, -0.5rem);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, 0);
		}
	}

	.controller-stack {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-top: 0;
	}

	.controller-stack-host {
		padding-bottom: max(0.5rem, env(safe-area-inset-bottom));
	}

	.controller-score-card {
		border-radius: 1rem;
	}

	@media (max-width: 640px) {
		.controller-stack-player {
			gap: 0.5rem;
			min-height: calc(100dvh - 2rem);
			/* Keep the final answer above the fixed reaction buttons when scrolled down. */
			padding-bottom: calc(4.5rem + env(safe-area-inset-bottom));
		}

		.controller-player-input {
			min-height: 0;
		}

		.controller-player-input-map {
			flex: 1;
			display: flex;
			min-height: 0;
		}

		.controller-player-input-map :global(.map-answer-card) {
			flex: 1;
		}

		.controller-score-card {
			box-shadow: none;
		}

		.controller-manual-score {
			gap: 0.6rem;
		}
	}

	@media (min-width: 641px) {
		.scoreboard-visible-chip {
			right: auto;
			max-width: min(28rem, calc(100vw - 2rem));
		}
	}
</style>
