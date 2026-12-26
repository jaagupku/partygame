<script lang="ts">
	import DrawingPlayer from '#lib/components/drawing/DrawingPlayer.svelte';
	import ContinueGame from '#lib/components/setup/ContinueGame.svelte';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { createControllerStore } from '#lib/controller-store.js';
	import AppMark from '#lib/components/AppMark.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import HostStep from '#lib/components/phone/HostStep.svelte';
	import PhoneFrame from '#lib/components/phone/PhoneFrame.svelte';
	import PhoneMessage from '#lib/components/phone/PhoneMessage.svelte';
	import ProfileForm from '#lib/components/phone/ProfileForm.svelte';
	import PencilBadge from '#lib/components/PencilBadge.svelte';
	import GameConnectionStatus from '#lib/components/GameConnectionStatus.svelte';
	import PlayerInputPanel from '#lib/components/controller/PlayerInputPanel.svelte';
	import ReactionBar from '#lib/components/controller/ReactionBar.svelte';
	import FinaleControllerCard from '#lib/components/endgame/FinaleControllerCard.svelte';
	import { createLocalStorageStore } from '#lib/local-storage-store.js';
	import { connectionLabel, messages, pageTitle } from '#lib/i18n.js';
	import type { ReactionEmoji } from '#lib/reactions.js';
	import { createReconnectingWebSocket } from '#lib/reconnecting-websocket.js';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { get, type Writable } from 'svelte/store';
	import { createPresentationSystem } from '#lib/presentation/system.js';
	import { selectPresentation } from '#lib/presentation/registry.js';
	import AudioControls from '#lib/presentation/AudioControls.svelte';
	import { appColorMode, definitionThemeStyle } from '#lib/theme.js';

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
	const waiting = $derived($controller.gameState === 'waiting_for_players');
	/** The run whose lobby the profile was opened in, so the next lobby starts closed. */
	let editingRun = $state<string>();
	const canSendReactions = $derived(!waiting);
	const you = $derived(playerMap.get($controller.id));
	const canStart = $derived($controller.isHost || canStartHostlessGame);
	const missingPlayers = $derived(
		$controller.drawingGame !== undefined &&
			$controller.players.filter((entry) => entry.status === 'connected' && !entry.isHost).length <
				3
	);
	const themeStyle = $derived.by(() => {
		void $appColorMode;
		return definitionThemeStyle($controller.theme);
	});
	const priceReadyVisible = $derived(
		!$controller.hostEnabled &&
			isConnected &&
			$controller.lobbyPhase === 'step_complete' &&
			$controller.displayPhase === 'answer_reveal' &&
			Boolean($controller.activeStep?.price_mode || $controller.activeStep?.calorie_mode)
	);
	/** Screens whose last row sits beside the reaction button. */
	const overlap = $derived(
		!$controller.isHost &&
			!gameFinished &&
			!waiting &&
			(Boolean($controller.drawingGame) ||
				priceReadyVisible ||
				canContinueHostlessInfoSlide ||
				($controller.activeStep?.input_kind === 'drawing' &&
					$controller.displayPhase !== 'drawing_vote'))
	);
	const phoneTimer = $derived.by<RuntimeStepState['timer'] | undefined>(() => {
		if (waiting || gameFinished) return undefined;
		if ($controller.drawingGame) return mashupTimer;
		return $controller.lobbyPhase === 'question_active' &&
			$controller.displayPhase !== 'answer_reveal'
			? $controller.activeStep?.timer
			: undefined;
	});

	// Mashup sends only the end of a phase, so the line starts full when the phase is first seen.
	let mashupTimer = $state<RuntimeStepState['timer']>();
	let mashupPhase: number | undefined;
	let mashupSeconds = 0;
	$effect(() => {
		const view = $controller.drawingGame;
		if (!view?.deadline || view.paused || !['writing', 'drawing', 'voting'].includes(view.phase)) {
			mashupTimer = undefined;
			return;
		}
		const left = view.deadline - Date.now() / 1000;
		if (view.phase_id !== mashupPhase) {
			mashupPhase = view.phase_id;
			mashupSeconds =
				view.phase === 'drawing' && view.drawing_count && view.drawing_seconds
					? view.drawing_count * view.drawing_seconds
					: left;
		}
		mashupTimer = {
			seconds: Math.max(mashupSeconds, left),
			ends_at: view.deadline,
			enforced: true
		};
	});

	/** The place held when the question began, to show the climb on the reveal. */
	let placeBefore = $state<number>();
	$effect(() => {
		void $controller.activeStep?.id;
		placeBefore = untrack(() => currentPlayerStanding?.place);
	});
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

	function sendAction(msg: Record<string, unknown>, playerId = $controller.id) {
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				...msg,
				player_id: playerId
			})
		);
	}

	/** Host actions name the player they are about themselves. */
	function sendHostAction(msg: Record<string, unknown>) {
		sendAction(msg, (msg.player_id as string | undefined) ?? $controller.id);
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

	function reviewSubmission(playerId: string, accepted: boolean) {
		if (!pendingReviewedPlayerIds.includes(playerId)) {
			pendingReviewedPlayerIds = [...pendingReviewedPlayerIds, playerId];
		}
		socket?.send(
			JSON.stringify({
				run_id: $controller.runId ?? lobby().id,
				type_: 'review_submission',
				player_id: playerId,
				accepted,
				points_override: accepted ? $controller.activeStep?.evaluation_points : undefined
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

<GameConnectionStatus
	connected={isConnected}
	connectionLabel={connectionLabel(isConnected)}
	showInline={false}
	showDisconnectedChip={true}
/>

{#snippet hostHeader()}
	{@const round = $controller.activeRound}
	<header class="host-header">
		{#if round && !waiting && !gameFinished}
			<p>{$messages.hostPhone.round(round.number)}</p>
			{#if round.step_number && round.step_total}
				<span>{$messages.tv.questionOf(round.step_number, round.step_total)}</span>
			{/if}
		{:else}
			<AppMark size={36} />
			<p>{$messages.common.appName}</p>
		{/if}
	</header>
{/snippet}

{#snippet reactions()}
	<ReactionBar connected={isConnected} onReact={sendReaction} />
{/snippet}

<div class="phone-page" style={themeStyle}>
	<PhoneFrame
		player={you}
		place={waiting ? undefined : currentPlayerStanding?.place}
		score={currentPlayerStanding?.score}
		timer={$controller.isHost ? undefined : phoneTimer}
		header={$controller.isHost ? hostHeader : undefined}
		corner={canSendReactions && !$controller.isHost ? reactions : undefined}
		{overlap}
	>
		{#if waiting && you && editingRun !== undefined && editingRun === $controller.runId}
			<ProfileForm player={you} onclose={() => (editingRun = undefined)} />
		{:else if waiting}
			<PhoneMessage>
				{#if you}
					<button
						type="button"
						class="you"
						aria-label={$messages.phone.editProfile}
						onclick={() => (editingRun = $controller.runId)}
					>
						<Avatar
							name={you.name}
							avatarKind={you.avatar_kind}
							avatarPresetKey={you.avatar_preset_key}
							avatarUrl={you.avatar_url}
							sizeClass="h-[140px] w-[140px]"
						/>
						<PencilBadge />
					</button>
				{/if}
				<h1 class="big">{$messages.phone.youreIn}</h1>
				<div class="others">
					{#each $controller.players.filter((entry) => entry.id !== $controller.id) as entry (entry.id)}
						<Avatar
							name={entry.name}
							avatarKind={entry.avatar_kind}
							avatarPresetKey={entry.avatar_preset_key}
							avatarUrl={entry.avatar_url}
							sizeClass="h-9 w-9"
						/>
					{/each}
				</div>
			</PhoneMessage>
			{#if presentation.profile}<AudioControls system={soundSystem} phone />{/if}
			{#if canStart}
				{#if missingPlayers}<p class="hint">{$messages.phone.needPlayers(3)}</p>{/if}
				<button
					type="button"
					class="phone-action start"
					disabled={missingPlayers || !isConnected}
					onclick={startGame}
				>
					{$messages.phone.start}
				</button>
			{/if}
		{:else if gameFinished}
			{#if $controller.endGame?.revealed}
				<FinaleControllerCard
					endGame={$controller.endGame}
					playerId={$controller.id}
					player={you}
				/>
			{:else}
				<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
			{/if}
			<div class="after">
				{#if $controller.isHost}
					{#if $controller.endGame?.revealed}
						<button
							type="button"
							class="phone-action"
							onclick={advanceEndGameStage}
							disabled={$controller.endGame.sequence_stage === 'scoreboard'}
						>
							{$messages.phone.next}
						</button>
						<div class="pair">
							<button type="button" class="phone-action quiet" onclick={revealEndGame}>
								{$messages.hostPhone.replayFinale}
							</button>
							<button
								type="button"
								class="phone-action quiet"
								aria-pressed={$controller.endGame.autoplay_enabled}
								onclick={toggleEndGameAutoplay}
							>
								{$messages.hostPhone.autoplay}
							</button>
						</div>
					{:else}
						<button type="button" class="phone-action" onclick={revealEndGame}>
							{$messages.hostPhone.showFinale}
						</button>
					{/if}
				{/if}
				{#if canStart}
					{#key $controller.runId}
						<ContinueGame
							lobbyId={lobby().id}
							quiet={$controller.isHost && $controller.endGame?.sequence_stage !== 'scoreboard'}
							onprepared={requestResync}
						/>
					{/key}
				{/if}
			</div>
		{:else if $controller.drawingGame?.is_participant}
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
			<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
		{:else if $controller.isHost}
			{#if $controller.activeItem?.type_ === 'round_intro'}
				<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
			{:else}
				<HostStep
					game={$controller}
					pendingIds={pendingReviewedPlayerIds}
					send={sendHostAction}
					onNext={nextStep}
					onReview={reviewSubmission}
				/>
			{/if}
		{:else}
			<PlayerInputPanel
				bind:this={playerInputPanel}
				activeStep={$controller.activeStep}
				baseInputDisabled={basePlayerInputDisabled}
				buzzerActive={$controller.buzzerActive}
				buzzedPlayerId={$controller.buzzedPlayerId}
				players={playerMap}
				{canContinueHostlessInfoSlide}
				disabledBuzzerPlayerIds={$controller.disabledBuzzerPlayerIds}
				displayPhase={$controller.displayPhase}
				drawingItems={$controller.drawingItems ?? []}
				ownDrawingId={$controller.ownDrawingId}
				hasSubmitted={$controller.hasSubmitted}
				playerId={$controller.id}
				showPriceReady={priceReadyVisible}
				priceReady={$controller.priceReadyPlayerIds.includes($controller.id)}
				onTogglePriceReady={togglePriceReady}
				submissionError={$controller.submissionError}
				result={$controller.stepResults?.find((entry) => entry.player_id === $controller.id)}
				revealedAnswer={$controller.revealedAnswer}
				answerResult={$controller.answerResult}
				place={currentPlayerStanding?.place}
				{placeBefore}
				onContinueInfoSlide={nextStep}
				onSubmitAnswer={submitAnswer}
				onSubmitDrawingVote={submitDrawingVote}
			/>
		{/if}
	</PhoneFrame>
</div>

<style>
	.phone-page {
		background: var(--party-bg-a);
		color: var(--party-ink);
	}
	.host-header {
		display: flex;
		height: 48px;
		flex-shrink: 0;
		align-items: center;
		gap: 12px;
	}
	.host-header p {
		flex: 1;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 700;
	}
	.host-header span {
		color: var(--party-subtle);
		font-size: 16px;
		font-weight: 600;
	}
	.you {
		position: relative;
		border-radius: 50%;
	}
	.big {
		font-size: 34px;
		font-weight: 700;
		line-height: 1.1;
	}
	.others {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
	}
	.hint {
		color: var(--party-subtle);
		font-size: 17px;
		font-weight: 600;
		padding-bottom: 12px;
		text-align: center;
	}
	.start {
		height: 72px;
		font-size: 26px;
	}
	.after {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
	.after [aria-pressed='true'] {
		box-shadow: inset 0 0 0 2px var(--party-primary-ink);
	}
</style>
