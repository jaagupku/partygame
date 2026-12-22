<script lang="ts">
	import { exitDisplayFullscreen } from '#lib/display-fullscreen.js';
	import { idleCursor } from '#lib/idle-cursor.js';
	import { screenWakeLock } from '#lib/screen-wake-lock.js';
	import { browser } from '$app/env';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { fade } from 'svelte/transition';
	import GameConnectionStatus from '#lib/components/GameConnectionStatus.svelte';
	import FinaleDisplay from '#lib/components/endgame/FinaleDisplay.svelte';
	import ReactionBurstOverlay from '#lib/components/host/ReactionBurstOverlay.svelte';
	import LobbyScreen from '#lib/components/tv/LobbyScreen.svelte';
	import MashupStage from '#lib/components/tv/MashupStage.svelte';
	import RoundIntro from '#lib/components/tv/RoundIntro.svelte';
	import StandingsScreen from '#lib/components/tv/StandingsScreen.svelte';
	import StepScreen from '#lib/components/tv/StepScreen.svelte';
	import { standings } from '#lib/components/tv/standings.js';
	import { createGameStore } from '#lib/game-store.js';
	import { connectionLabel, messages, pageTitle } from '#lib/i18n.js';
	import { createQrCodeDataUrl } from '#lib/qr-code.js';
	import { createReconnectingWebSocket } from '#lib/reconnecting-websocket.js';
	import { createPresentationSystem } from '#lib/presentation/system.js';
	import { selectPresentation } from '#lib/presentation/registry.js';
	import AudioControls from '#lib/presentation/AudioControls.svelte';
	import GameStage from '#lib/stage/GameStage.svelte';
	import { appColorMode, definitionThemeStyle } from '#lib/theme.js';
	import { waitingPlayers } from '#lib/waiting-players.js';

	const { data } = $props();
	const lobby = () => data.lobby;
	const SAFETY_RESYNC_INTERVAL_MS = 120_000;
	const RESYNC_RETRY_MS = 3_000;
	const definitionTitle = () =>
		$game.game_type === 'price_guessing'
			? $messages.priceGame.title
			: $game.definition_title ||
				data.definitionTitle ||
				$game.definition_id ||
				$messages.definitions.untitledDefinition;

	const game = createGameStore(lobby());
	const soundSystem = createPresentationSystem('host-display');
	const presentation = $derived(selectPresentation($game));
	let isConnected = $state(false);
	let socket: ReturnType<typeof createReconnectingWebSocket> | null = null;
	let resyncPending = $state(false);
	let resyncRetryTimeoutId: number | null = null;
	let resyncIntervalId = $state<number | null>(null);
	let joinQrDataUrl = $state('');
	const joinAddress = browser ? `${window.location.host}/play` : '';
	const playerMap = $derived(new Map($game.players.map((player) => [player.id, player])));
	const playing = $derived($game.players.filter((player) => player.id !== $game.host_id));
	const waiting = $derived(waitingPlayers($game));
	const starter = $derived($game.players.find((player) => player.id === $game.starter_id));
	const canPickHost = $derived(Boolean(data.canManage) && $game.host_enabled);
	const themeStyle = $derived.by(() => {
		// "System" games follow the app's light or dark choice.
		void $appColorMode;
		return definitionThemeStyle($game.theme);
	});
	const roundLabel = $derived(
		$game.activeRound && $game.activeRound.total > 1
			? $game.activeRound.title?.trim() || $messages.gameplay.roundNumber($game.activeRound.number)
			: definitionTitle()
	);

	// The standings show what changed since they were last on screen.
	let scoresShown = $state.raw(new Map<string, number>());
	let standingsOpen = false;
	$effect(() => {
		const open = $game.scoreboardVisible;
		const lobbyPhase = $game.state === 'waiting_for_players';
		untrack(() => {
			if (lobbyPhase || (standingsOpen && !open) || !scoresShown.size)
				scoresShown = new Map($game.players.map((player) => [player.id, player.score]));
			standingsOpen = open;
		});
	});

	const MAX_ACTIVE_REACTIONS = 36;

	type ActiveReaction = {
		instanceId: string;
		reaction: string;
		xPercent: number;
		driftX: number;
		sizeRem: number;
		rotationDeg: number;
		durationMs: number;
		delayMs: number;
		expiresAt: number;
	};

	let activeReactions = $state<ActiveReaction[]>([]);
	let lastReactionInstanceId = $state<string | undefined>(undefined);
	let reactionCleanupIntervalId = $state<number | null>(null);
	let qrGenerationId = 0;

	$effect(() => {
		if ($game.state === 'waiting_for_players') {
			activeReactions = [];
			lastReactionInstanceId = undefined;
		}
	});

	function addReactionEffect(event: PlayerReactionEvent) {
		const durationMs = 2600 + Math.random() * 1200;
		const nextReaction: ActiveReaction = {
			instanceId: event.instance_id,
			reaction: event.reaction,
			xPercent: 10 + Math.random() * 80,
			driftX: -160 + Math.random() * 320,
			sizeRem: 3.6 + Math.random() * 2,
			rotationDeg: -16 + Math.random() * 32,
			durationMs,
			delayMs: Math.random() * 120,
			expiresAt: Date.now() + durationMs + 500
		};
		activeReactions = [...activeReactions.slice(-(MAX_ACTIVE_REACTIONS - 1)), nextReaction];
	}

	function cleanupExpiredReactions() {
		const now = Date.now();
		activeReactions = activeReactions.filter((entry) => entry.expiresAt > now);
	}

	$effect(() => {
		const reaction = $game.lastReaction;
		if (!reaction || reaction.instance_id === lastReactionInstanceId) {
			return;
		}
		lastReactionInstanceId = reaction.instance_id;
		addReactionEffect(reaction);
	});

	$effect(() => {
		if (!browser || !$game.join_code) {
			return;
		}
		const nextJoinUrl = new URL('/play', window.location.origin);
		nextJoinUrl.searchParams.set('join_code', $game.join_code);
		const joinUrl = nextJoinUrl.toString();
		const generationId = ++qrGenerationId;
		void createQrCodeDataUrl(joinUrl).then((dataUrl) => {
			if (generationId === qrGenerationId) {
				joinQrDataUrl = dataUrl;
			}
		});
	});

	// Lobby changes may be the only update before a long answer countdown.
	$effect(() => {
		if (!isConnected || !($game.state === 'waiting_for_players')) return;
		const interval = window.setInterval(requestResync, RESYNC_RETRY_MS);
		return () => clearInterval(interval);
	});

	onMount(() => {
		if (!browser) {
			return;
		}
		soundSystem.syncState(get(game), { baseline: true });
		soundSystem.start(() => get(game));
		const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
		socket = createReconnectingWebSocket(
			`${protocol}://${window.location.host}/api/v1/game/${lobby().id}/host`,
			{
				onMessage: (data) => {
					const message = JSON.parse(data) as { type_: string };
					const resyncSnapshot =
						message.type_ === 'runtime_snapshot' &&
						resyncPending &&
						$game.state !== 'waiting_for_players';
					const result = game.onMessage(data);
					soundSystem.handleEvent(message, get(game));
					soundSystem.syncState(get(game), { suppressCues: resyncSnapshot });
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
		reactionCleanupIntervalId = window.setInterval(() => {
			cleanupExpiredReactions();
		}, 500);
		return () => {
			clearResyncPending();
			if (resyncIntervalId !== null) {
				clearInterval(resyncIntervalId);
				resyncIntervalId = null;
			}
			if (reactionCleanupIntervalId !== null) {
				clearInterval(reactionCleanupIntervalId);
				reactionCleanupIntervalId = null;
			}
			soundSystem.dispose();
			socket?.close();
			socket = null;
		};
	});

	onDestroy(() => {
		exitDisplayFullscreen();
		clearResyncPending();
		if (resyncIntervalId !== null) {
			clearInterval(resyncIntervalId);
			resyncIntervalId = null;
		}
		if (reactionCleanupIntervalId !== null) {
			clearInterval(reactionCleanupIntervalId);
			reactionCleanupIntervalId = null;
		}
		soundSystem.dispose();
		socket?.close();
		socket = null;
	});

	function requestResync() {
		if (resyncPending) {
			return;
		}
		const sent = socket?.send(
			JSON.stringify({
				run_id: $game.run_id ?? lobby().id,
				type_: 'resync_request',
				last_revision: $game.lastRevision
			})
		);
		if (sent) {
			resyncPending = true;
			resyncRetryTimeoutId = window.setTimeout(() => {
				clearResyncPending();
				if (isConnected) requestResync();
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

	function setHost(playerId: string) {
		if (!data.canManage || $game.state !== 'waiting_for_players' || !$game.host_enabled) return;
		socket?.send(
			JSON.stringify({
				run_id: $game.run_id ?? lobby().id,
				type_: 'set_host',
				player_id: playerId
			})
		);
	}
</script>

<svelte:head>
	<title>{pageTitle(`${definitionTitle()} | ${$messages.hostView.hostLobbyTitle}`)}</title>
</svelte:head>

<div class="tv" style={themeStyle}>
	<GameStage>
		{#if $game.state === 'waiting_for_players'}
			<LobbyScreen
				title={definitionTitle()}
				joinCode={$game.join_code}
				joinUrl={joinAddress}
				qr={joinQrDataUrl}
				players={$game.players}
				hostEnabled={$game.host_enabled}
				{starter}
				onpick={canPickHost ? setHost : undefined}
			>
				{#snippet audio()}
					{#if presentation.profile}<AudioControls system={soundSystem} />{/if}
				{/snippet}
			</LobbyScreen>
		{:else}
			<div class="game" use:idleCursor use:screenWakeLock>
				{#if $game.endGame?.revealed}
					<FinaleDisplay
						drawingGame={$game.drawingGame}
						lobbyId={lobby().id}
						runId={$game.run_id ?? lobby().id}
						endGame={$game.endGame}
						{playerMap}
						title={definitionTitle()}
					/>
				{:else if $game.phase === 'finished' && $game.endGame}
					<div class="message">
						<p>{definitionTitle()}</p>
						<h1>{$messages.tv.finalResults}</h1>
					</div>
				{:else if $game.drawingGame}
					<MashupStage
						view={$game.drawingGame}
						players={$game.players}
						{waiting}
						oncue={(name, key) => soundSystem.handleCue(name, `${presentation.runId}:${key}`)}
					/>
				{:else if $game.activeItem?.type_ === 'round_intro'}
					<RoundIntro round={$game.activeItem.round} />
				{:else if $game.activeStep}
					{#key $game.activeStep.id}
						<div class="enter">
							<StepScreen
								step={$game.activeStep}
								round={$game.activeRound}
								displayPhase={$game.displayPhase}
								paused={$game.phase !== 'question_active'}
								players={playing}
								submittedIds={$game.submittedPlayerIds}
								readyIds={$game.priceReadyPlayerIds}
								{waiting}
								buzzerActive={$game.buzzerActive}
								buzzedPlayerId={$game.buzzedPlayerId}
								revealedAnswer={$game.revealedAnswer}
								note={$game.revealedNote}
								revealedSubmission={$game.revealedSubmission}
								results={$game.stepResults}
								drawingItems={$game.drawingItems}
								votedIds={$game.drawingVotedPlayerIds}
								hostless={!$game.host_enabled}
							/>
						</div>
					{/key}
				{:else}
					<div class="message"><h1>{definitionTitle()}</h1></div>
				{/if}
				{#if $game.scoreboardVisible && !$game.endGame?.revealed}
					<div class="overlay" transition:fade={{ duration: 220 }}>
						<StandingsScreen
							title={$messages.tv.standings}
							kicker={roundLabel}
							rows={standings($game.players, scoresShown)}
						/>
					</div>
				{/if}
				<ReactionBurstOverlay
					reactions={activeReactions}
					label={$messages.gameplay.reactionBurstOverlayLabel}
				/>
			</div>
		{/if}
		<GameConnectionStatus
			connected={isConnected}
			connectionLabel={connectionLabel(isConnected)}
			showInline={false}
			showDisconnectedChip={true}
		/>
	</GameStage>
</div>

<style>
	.tv {
		height: 100%;
		background: var(--party-bg-a);
		color: var(--party-ink);
	}
	.game,
	.enter,
	.overlay {
		position: absolute;
		inset: 0;
	}
	.enter {
		animation: enter 320ms ease both;
	}
	.overlay {
		z-index: 5;
	}
	.message {
		display: grid;
		height: 100%;
		align-content: center;
		justify-items: center;
		gap: 24px;
		padding: 0 128px;
		text-align: center;
	}
	.message p {
		color: var(--party-subtle);
		font-size: 44px;
		font-weight: 600;
	}
	.message h1 {
		font-size: 120px;
		font-weight: 700;
		line-height: 1.05;
	}
	:global(.game-stage-viewport:has([data-cursor-idle])),
	.game:global([data-cursor-idle]),
	.game:global([data-cursor-idle]) :global(*) {
		cursor: none !important;
	}
	@keyframes enter {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.enter {
			animation: none;
		}
	}
</style>
