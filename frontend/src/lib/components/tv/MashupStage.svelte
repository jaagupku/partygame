<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { drawingText } from '#lib/components/drawing/helpers.js';
	import {
		INTRO_SECONDS,
		drawingSegment,
		isIntroPhase,
		revealElapsed,
		revealStep,
		serverRemaining,
		voteStartsAt
	} from '#lib/components/drawing/reveal.js';
	import { messages } from '#lib/i18n.js';
	import { fitText } from '#lib/stage/fit-text.js';
	import type { WaitingAction } from '#lib/waiting-players.js';
	import AnswerFaces from './AnswerFaces.svelte';
	import AnswerTray from './AnswerTray.svelte';
	import ArtGrid from './ArtGrid.svelte';
	import ArtTile from './ArtTile.svelte';
	import BusyScreen from './BusyScreen.svelte';
	import PlayerFace from './PlayerFace.svelte';
	import TvHeader from './TvHeader.svelte';

	let {
		view,
		players,
		waiting = { players: [] },
		oncue
	}: {
		view: DrawingGameView;
		players: Player[];
		waiting?: { action?: WaitingAction; players: Player[] };
		/** Live countdown and results milestones, keyed per phase. */
		oncue?: (name: string, key: string) => void;
	} = $props();

	const playerMap = $derived(new Map(players.map((player) => [player.id, player])));
	const taking = $derived(players.filter((player) => view.participant_ids.includes(player.id)));
	const busy = $derived(view.phase === 'writing' || view.phase === 'drawing');
	const intro = $derived(isIntroPhase(view.phase));
	const results = $derived(view.phase === 'results');
	const matchup = $derived(view.matchup);

	let now = $state(Date.now() / 1000);
	onMount(() => {
		const timer = setInterval(() => (now = Date.now() / 1000), 200);
		return () => clearInterval(timer);
	});
	const seconds = $derived(
		Math.max(
			0,
			Math.ceil(view.paused ? (view.remaining_seconds ?? 0) : (view.deadline ?? now) - now)
		)
	);
	// The phase length is not sent, so the ring starts full at the first time this screen saw.
	let ringKey = -1;
	let ringTotal = $state(1);
	$effect.pre(() => {
		const left = seconds;
		if (ringKey !== view.phase_id) {
			ringKey = view.phase_id;
			ringTotal = Math.max(1, left);
		} else if (left > untrack(() => ringTotal)) ringTotal = left;
	});
	const total = $derived(
		view.phase === 'drawing' && view.drawing_seconds
			? view.drawing_seconds * (view.drawing_count ?? 1)
			: ringTotal
	);
	const segment = $derived(drawingSegment(view, seconds));
	/** The nudge to switch drawings stays up briefly, then settles into a plain label. */
	const moveOn = $derived(!!segment && segment.index > 0 && segment.into < 10);

	// Warnings only follow a countdown seen live, so reconnecting near the end stays quiet.
	let watchedPhase = -1;
	let lowest = Infinity;
	$effect(() => {
		const left = seconds;
		if (!oncue || view.paused || !['writing', 'drawing', 'voting'].includes(view.phase)) return;
		if (watchedPhase !== view.phase_id) {
			watchedPhase = view.phase_id;
			lowest = left;
			return;
		}
		for (const mark of [5, 3, 2, 1])
			if (left <= mark && mark < lowest)
				oncue(mark === 5 ? 'timerWarning' : 'timerTick', `${view.phase_id}:countdown:${mark}`);
		lowest = Math.min(lowest, left);
	});
	let watchedSegment = '';
	$effect(() => {
		const current = segment ? `${view.phase_id}:${segment.index}` : '';
		if (oncue && moveOn && !view.paused && watchedSegment && current !== watchedSegment)
			oncue('timerWarning', `${view.phase_id}:segment:${segment!.index}`);
		watchedSegment = current;
	});

	// Results: every screen follows the server's position in the reveal, including reloads.
	let elapsed = $state(0);
	let elapsedPhase = -1;
	let reducedMotion = $state(false);
	const duration = $derived(view.reveal_duration ?? 12);
	const legacy = $derived(view.reveal_duration == null || view.server_time == null);
	const step = $derived(revealStep(legacy ? Infinity : elapsed, duration, reducedMotion));
	$effect(() => {
		if (!results) return;
		const fromServer = revealElapsed(view);
		const same = elapsedPhase === view.phase_id;
		elapsedPhase = view.phase_id;
		const anchor =
			view.paused || !same
				? fromServer
				: Math.max(
						fromServer,
						untrack(() => elapsed)
					);
		const length = view.reveal_duration ?? 12;
		const receivedAt = performance.now();
		elapsed = anchor;
		if (view.paused || !Number.isFinite(anchor)) return;
		let frame = requestAnimationFrame(function tick() {
			elapsed = Math.min(length, anchor + (performance.now() - receivedAt) / 1000);
			if (elapsed < length) frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	// Milestone sounds follow stages reached live; a reload into a later stage stays quiet.
	let lastStage: string | undefined;
	$effect(() => {
		const stage = results ? `${view.phase_id}:${step.stage}` : undefined;
		if (
			stage &&
			lastStage?.startsWith(`${view.phase_id}:`) &&
			stage !== lastStage &&
			!view.paused &&
			['revealVotes', 'revealPoints', 'revealBonuses'].includes(step.stage)
		)
			oncue?.(step.stage, stage);
		lastStage = stage;
	});
	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		const update = () => (reducedMotion = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	const votes = $derived(
		(matchup?.revealed_votes ?? []).map((vote, index, all) => ({
			...vote,
			startsAt: voteStartsAt(index, all.length, duration)
		}))
	);
	const highest = $derived(Math.max(0, ...(matchup?.drawings ?? []).map((art) => art.points)));
	const criterion = $derived(drawingText(matchup?.criterion, 'criterion', view.language));
	const topic = $derived(drawingText(matchup?.topic, 'topic', view.language));
	const briefSize = $derived(
		fitText([topic, criterion], { width: 860, height: 130, maxLines: 2 }, [56, 50, 44, 38, 32])
	);
	const pill = $derived(
		view.paused
			? $messages.tv.paused
			: results
				? matchup?.allocation === 'uncontested'
					? $messages.tv.onlyDrawing
					: matchup?.allocation === 'no_votes'
						? $messages.tv.noVotes
						: $messages.tv.results
				: intro
					? $messages.tv.votingSoon
					: ''
	);
</script>

<section class="stage" class:tight={!busy} data-drawing-stage={view.phase}>
	<TvHeader
		label={$messages.drawingMashup.title}
		step={view.matchup_count > 0 && matchup
			? $messages.tv.topicOf(view.matchup_number, view.matchup_count)
			: ''}
		{pill}
		seconds={busy || results || intro ? undefined : seconds}
		duration={total}
		paused={view.paused}
	>
		{#snippet aside()}
			{#if view.phase === 'voting'}
				<AnswerFaces
					players={taking}
					done={taking.filter((p) => !(view.waiting_ids ?? []).includes(p.id)).map((p) => p.id)}
					waiting={waiting.players}
					action={waiting.action}
					size={56}
				/>
			{/if}
		{/snippet}
	</TvHeader>

	{#if busy}
		<BusyScreen
			title={view.phase === 'writing' ? $messages.tv.writePrompts : $messages.drawingMashup.drawing}
			{seconds}
			{total}
			paused={view.paused}
		>
			{#if segment && segment.count > 1}
				<div class="segments" aria-hidden="true">
					{#each { length: segment.count } as _, i (i)}
						<i class:on={i <= segment.index}></i>
					{/each}
				</div>
				<p class="segment" class:move-on={moveOn} role="status">
					{moveOn
						? $messages.drawingMashup.moveOn(segment.index + 1)
						: $messages.drawingMashup.drawingOf(segment.index + 1, segment.count)}
				</p>
			{/if}
		</BusyScreen>
		<AnswerTray
			count={$messages.tv.countOf(view.ready_ids.length, view.participant_ids.length)}
			text={$messages.tv.ready}
			players={taking}
			done={view.ready_ids}
			waiting={waiting.players}
			action={waiting.action}
		/>
	{:else if matchup}
		<div class="brief" style:--size={`${briefSize}px`}>
			<div>
				<div class="kicker">
					<p>{$messages.tv.topic}</p>
					{#if results && step.bonusesVisible && matchup.topic_author}
						{@render bonus(matchup.topic_author, matchup.topic_points)}
					{/if}
				</div>
				<h1>{topic}</h1>
			</div>
			<div class="twist" role="status" aria-live="polite">
				<div class="kicker">
					<p>{$messages.tv.plotTwist}</p>
					{#if results && step.bonusesVisible && matchup.criterion_author}
						{@render bonus(matchup.criterion_author, matchup.criterion_points)}
					{/if}
				</div>
				{#if criterion}
					<h1 class="criterion" class:pop={view.phase === 'criterion_reveal'}>{criterion}</h1>
				{:else}
					<span class="secret" aria-label={$messages.drawingMashup.criterionSecret}>?</span>
				{/if}
			</div>
		</div>
		{#if matchup.drawings.length}
			<ArtGrid items={matchup.drawings}>
				{#snippet children(artwork, i)}
					{@const arrived = votes.filter(
						(vote) => vote.drawing_id === artwork.id && (legacy || elapsed >= vote.startsAt)
					)}
					<ArtTile
						id={artwork.id}
						drawing={artwork.value}
						letter={String.fromCharCode(65 + i)}
						artist={results ? players.find((p) => p.name === artwork.player_name) : undefined}
						artistName={results ? (artwork.player_name ?? '') : ''}
						points={results && step.pointsVisible
							? artwork.points
								? `+${Math.round(artwork.points * step.pointsProgress)}`
								: '0'
							: undefined}
						win={results && step.pointsVisible && highest > 0 && artwork.points === highest}
						voters={results
							? arrived.flatMap((vote) => {
									const player = playerMap.get(vote.voter_id);
									return player ? [{ player }] : [];
								})
							: []}
					/>
				{/snippet}
			</ArtGrid>
		{:else}
			<p class="none">{$messages.tv.noDrawings}</p>
		{/if}
	{:else}
		<BusyScreen title={$messages.drawingMashup.waiting} />
	{/if}
</section>

{#snippet bonus(author: string, points: number)}
	{@const player = players.find((p) => p.name === author)}
	<div class="bonus">
		{#if player}<PlayerFace {player} size={44} />{:else}<span>{author}</span>{/if}
		<b>👍 {points / 10} · +{points}</b>
	</div>
{/snippet}

{#if intro}
	<!-- Restart from the authoritative position whenever a new snapshot arrives. -->
	{#key `${view.phase_id}:${view.paused}:${view.deadline}:${view.server_time}`}
		{@const length = INTRO_SECONDS[view.phase as keyof typeof INTRO_SECONDS]}
		{@const left = Math.min(length, serverRemaining(view))}
		<div
			class="progress"
			class:paused={view.paused}
			role="progressbar"
			aria-label={$messages.drawingMashup.introProgress}
			aria-valuemin="0"
			aria-valuemax={length}
			aria-valuenow={Math.round(length - left)}
		>
			<i style:--from={1 - left / length} style:animation-duration={`${left}s`}></i>
		</div>
	{/key}
{/if}

<style>
	.stage {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 40px;
		padding: 24px 64px 40px;
	}
	.tight {
		gap: 24px;
	}
	.none {
		margin: auto;
		color: var(--party-subtle);
		font-size: 56px;
		font-weight: 700;
	}
	.brief {
		display: grid;
		flex-shrink: 0;
		gap: 24px;
		grid-template-columns: 1fr 1fr;
	}
	.brief > div {
		min-width: 0;
	}
	.kicker {
		display: flex;
		height: 52px;
		align-items: center;
		gap: 24px;
		color: var(--party-subtle);
	}
	.kicker p {
		font-size: 28px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.twist .kicker p,
	.criterion {
		color: var(--party-primary-ink);
	}
	h1,
	.secret {
		font-family: var(--font-display);
		font-size: var(--size);
		font-weight: 700;
		line-height: 1.12;
		overflow-wrap: anywhere;
	}
	.secret {
		display: inline-grid;
		width: 104px;
		height: 62px;
		border: 3px dashed var(--party-border);
		border-radius: 18px;
		color: var(--party-subtle);
		font-size: 40px;
		place-items: center;
	}
	.pop {
		animation: twist-in 520ms cubic-bezier(0.2, 0.9, 0.2, 1.25) both;
		transform-origin: 0 50%;
	}
	.bonus {
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--party-ink);
		font-size: 28px;
		animation: bonus-in 360ms ease both;
	}
	.bonus b {
		border-radius: 999px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		padding: 4px 18px;
		font-family: var(--font-display);
		font-size: 28px;
	}
	.segments {
		display: flex;
		gap: 14px;
	}
	.segments i {
		width: 180px;
		height: 16px;
		border-radius: 999px;
		background: var(--party-border);
	}
	.segments .on {
		background: var(--party-primary-ink);
	}
	.segment {
		color: var(--party-subtle);
		font-size: 40px;
		font-weight: 600;
	}
	.move-on {
		color: var(--party-primary-ink);
		font-size: 48px;
	}
	.progress {
		position: absolute;
		right: 0;
		bottom: 0;
		left: 0;
		height: 10px;
		background: var(--party-border);
	}
	.progress i {
		display: block;
		height: 100%;
		background: var(--party-primary-ink);
		animation: fill linear both;
		transform-origin: 0 50%;
	}
	.paused i {
		animation-play-state: paused;
	}
	@keyframes fill {
		from {
			transform: scaleX(var(--from));
		}
	}
	@keyframes twist-in {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
	@keyframes bonus-in {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pop,
		.bonus {
			animation: none;
		}
	}
</style>
