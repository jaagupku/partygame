<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { productView } from '#lib/components/tv/product-view.js';
	import { locale, messages } from '#lib/i18n.js';
	import { formatRevealValue } from '#lib/reveal-format.js';
	import PointsSheet from './PointsSheet.svelte';

	/** Everything the host does while a question runs, on one phone screen. */
	let {
		game,
		pendingIds,
		send,
		onNext,
		onReview
	}: {
		game: ControllerState;
		/** Reviews sent but not confirmed yet. */
		pendingIds: string[];
		send: (message: Record<string, unknown>) => void;
		onNext: () => void;
		onReview: (playerId: string, accepted: boolean) => void;
	} = $props();

	let pointsOpen = $state(false);
	/** Verdicts given on this phone, so each answer keeps showing the right mark. */
	let verdicts = $state<Record<string, boolean>>({});
	let verdictStep = '';
	$effect(() => {
		const id = game.activeStep?.id ?? '';
		if (id === verdictStep) return;
		verdictStep = id;
		verdicts = {};
	});

	const step = $derived(game.activeStep);
	const players = $derived(
		game.players.filter((player) => player.id !== game.id && !player.isHost)
	);
	const names = $derived(new Map(players.map((player) => [player.id, player])));
	const reveal = $derived(game.displayPhase === 'answer_reveal');
	const product = $derived(Boolean(step?.price_mode || step?.calorie_mode));
	const buzzer = $derived(step?.input_kind === 'buzzer');
	const buzzed = $derived(
		buzzer && !reveal && game.buzzedPlayerId && !isReviewed(game.buzzedPlayerId)
			? names.get(game.buzzedPlayerId)
			: undefined
	);
	const answer = $derived.by(() => {
		if (!step) return '';
		if (product) {
			const view = productView(step, true, $messages, $locale);
			if (!view.reveal) return '';
			if (view.compare) return view.products.find((item) => item.id === view.winner)?.title ?? '';
			const value = view.products[0]?.value;
			return value === undefined ? '' : `${view.format(value)} ${view.unit}`.trim();
		}
		return game.hostAnswer?.value == null || step.evaluation_type === 'favorite_vote'
			? ''
			: formatRevealValue(game.hostAnswer.value);
	});
	const asks = $derived(Boolean(step && !['none', 'buzzer'].includes(step.input_kind)));
	const voting = $derived(game.displayPhase === 'drawing_vote');
	const doneIds = $derived(voting ? (game.drawingVotedPlayerIds ?? []) : game.submittedPlayerIds);
	const done = $derived(players.filter((player) => doneIds.includes(player.id)).length);
	const judged = $derived(
		step?.evaluation_type === 'host_judged' && !buzzer && (game.submissions?.length ?? 0) > 0
			? game.submissions!
			: []
	);
	const media = $derived(
		step?.media?.type_ === 'audio' || step?.media?.type_ === 'video' ? step.media : undefined
	);
	const kind = $derived(game.nextHostAction?.kind);
	const openQuestion = $derived(
		game.lobbyPhase === 'question_active' && step?.evaluation_type === 'host_judged' && asks
	);
	const primary = $derived.by(() => {
		const copy = $messages.hostPhone;
		if (game.reviewingHistory) return $messages.phone.next;
		if (kind === 'answer_reveal' && step?.evaluation_type === 'favorite_vote')
			return voting ? copy.showVotes : copy.startVote;
		if (kind === 'answer_reveal') return openQuestion ? copy.stopAnswers : copy.showAnswer;
		if (kind === 'next_question') return copy.nextQuestion;
		if (kind === 'round_intro') return copy.nextRound;
		if (kind === 'finale') return copy.finalResults;
		if (kind === 'blocked_review') return copy.checkAnswers;
		if (kind === 'reactivate_buzzers') return copy.openBuzzers;
		return $messages.phone.next;
	});

	function isReviewed(playerId: string) {
		return (
			pendingIds.includes(playerId) ||
			Boolean(game.submissions?.some((item) => item.player_id === playerId && item.reviewed))
		);
	}
	function review(playerId: string, accepted: boolean) {
		verdicts[playerId] = accepted;
		onReview(playerId, accepted);
	}
	function toggleBuzzers() {
		send({ type_: 'buzzer_state', active: !game.buzzerActive });
	}
	function run() {
		if (!game.reviewingHistory && kind === 'reactivate_buzzers') toggleBuzzers();
		else onNext();
	}
</script>

{#snippet icon(path: string)}
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
{/snippet}

<div class="host">
	{#if step}
		<section class="question">
			<p>{step.title}</p>
			{#if answer}<h1>{answer}</h1>{/if}
		</section>
	{/if}

	{#if buzzed}
		<div class="buzzed">
			<Avatar
				name={buzzed.name}
				avatarKind={buzzed.avatar_kind}
				avatarPresetKey={buzzed.avatar_preset_key}
				avatarUrl={buzzed.avatar_url}
				sizeClass="h-[132px] w-[132px]"
			/>
			<h2>{$messages.hostPhone.buzzed(buzzed.name)}</h2>
		</div>
		<div class="verdict">
			<button type="button" class="phone-action wrong" onclick={() => review(buzzed.id, false)}>
				{@render icon('M6 6l12 12M18 6L6 18')}{$messages.hostPhone.wrong}
			</button>
			<button type="button" class="phone-action" onclick={() => review(buzzed.id, true)}>
				{@render icon('M4 12.5l5 5L20 6.5')}{$messages.hostPhone.right}
			</button>
		</div>
	{:else}
		{#if judged.length}
			<ul class="answers">
				{#each judged as item (item.player_id)}
					{@const player = names.get(item.player_id)}
					{@const name = player?.name ?? ''}
					{@const reviewed = isReviewed(item.player_id)}
					<li>
						<Avatar
							{name}
							avatarKind={player?.avatar_kind}
							avatarPresetKey={player?.avatar_preset_key}
							avatarUrl={player?.avatar_url}
							sizeClass="h-10 w-10"
						/>
						<button
							type="button"
							class="value"
							aria-label={`${$messages.hostPhone.showOnTv(name)}: ${formatRevealValue(item.value)}`}
							onclick={() => send({ type_: 'revealed_submission', player_id: item.player_id })}
						>
							{step?.input_kind === 'drawing' ? name : formatRevealValue(item.value)}
						</button>
						<button
							type="button"
							class="mark no"
							class:on={verdicts[item.player_id] === false}
							disabled={reviewed}
							aria-label={`${$messages.hostPhone.wrong}: ${name}`}
							onclick={() => review(item.player_id, false)}
						>
							{@render icon('M6 6l12 12M18 6L6 18')}
						</button>
						<button
							type="button"
							class="mark yes"
							class:on={verdicts[item.player_id] === true}
							disabled={reviewed}
							aria-label={`${$messages.hostPhone.right}: ${name}`}
							onclick={() => review(item.player_id, true)}
						>
							{@render icon('M4 12.5l5 5L20 6.5')}
						</button>
					</li>
				{/each}
			</ul>
		{:else if (asks || voting) && !reveal}
			<div class="who">
				<ul>
					{#each players as player (player.id)}
						<li class:waiting={!doneIds.includes(player.id)}>
							<Avatar
								name={player.name}
								avatarKind={player.avatar_kind}
								avatarPresetKey={player.avatar_preset_key}
								avatarUrl={player.avatar_url}
								sizeClass="h-[38px] w-[38px]"
							/>
						</li>
					{/each}
				</ul>
				<b>{$messages.hostPhone.answeredBy(done, players.length)}</b>
			</div>
		{/if}
		{#if media && !game.reviewingHistory}
			<div class="media">
				<button
					type="button"
					class="play"
					aria-label={media.paused ? $messages.hostPhone.play : $messages.hostPhone.pause}
					onclick={() => send({ type_: 'media_playback', paused: !media.paused })}
				>
					{@render icon(media.paused ? 'M8 5l11 7-11 7z' : 'M8 5v14M16 5v14')}
				</button>
				<button
					type="button"
					aria-label={$messages.hostPhone.restartClip}
					onclick={() => send({ type_: 'media_playback', paused: false, restart: true })}
				>
					{@render icon('M11 6l-7 6 7 6zM20 6l-7 6 7 6z')}
				</button>
				<input
					type="range"
					min="0"
					max="100"
					step="5"
					value={Math.round((media.volume ?? 1) * 100)}
					aria-label={$messages.hostPhone.volume}
					oninput={(event) =>
						send({ type_: 'media_playback', volume: Number(event.currentTarget.value) / 100 })}
				/>
			</div>
		{/if}
		{#if !judged.length}<div class="space"></div>{/if}
		{#if buzzer && !reveal && kind !== 'reactivate_buzzers' && !game.reviewingHistory}
			<button type="button" class="phone-action quiet" onclick={toggleBuzzers}>
				{game.buzzerActive ? $messages.hostPhone.closeBuzzers : $messages.hostPhone.openBuzzers}
			</button>
		{/if}
		<div class="tools">
			<button
				type="button"
				disabled={!game.canReviewPrevious || (!game.reviewingHistory && !reveal)}
				onclick={() => send({ type_: 'show_previous_reveal' })}
			>
				{@render icon('M15 5l-7 7 7 7')}{$messages.hostPhone.back}
			</button>
			<button
				type="button"
				disabled={game.reviewingHistory || (product && reveal)}
				onclick={() => send({ type_: 'reset_step' })}
			>
				{@render icon('M4 12a8 8 0 1 0 3-6.2M4 4v5h5')}{$messages.hostPhone.restart}
			</button>
			<button
				type="button"
				disabled={game.reviewingHistory}
				aria-pressed={game.scoreboardVisible}
				onclick={() => send({ type_: 'scoreboard_visibility', visible: !game.scoreboardVisible })}
			>
				{@render icon('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01')}
				{game.scoreboardVisible ? $messages.hostPhone.hideScores : $messages.hostPhone.scores}
			</button>
			{#if !product}
				<button type="button" onclick={() => (pointsOpen = true)}>
					{@render icon('M12 5v14M5 12h14')}{$messages.hostPhone.points}
				</button>
			{/if}
		</div>
		<button
			type="button"
			class="phone-action primary"
			disabled={!game.reviewingHistory && Boolean(game.nextHostAction?.disabled)}
			onclick={run}
		>
			{primary}
		</button>
	{/if}
</div>

{#if pointsOpen}
	<PointsSheet
		{players}
		canScoreAgain={!game.reviewingHistory && step?.evaluation_type !== 'host_judged'}
		onclose={() => (pointsOpen = false)}
		onadd={(player_id, add_score) => send({ type_: 'update_score', player_id, add_score })}
		onscoreagain={() => send({ type_: 'scores_updated' })}
	/>
{/if}

<style>
	.host {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 14px;
		overflow-y: auto;
	}
	.question {
		display: flex;
		flex-shrink: 0;
		flex-direction: column;
		gap: 8px;
		border-radius: 22px;
		background: var(--party-surface);
		padding: 16px 18px;
	}
	.question p {
		display: -webkit-box;
		overflow: hidden;
		color: var(--party-subtle);
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}
	h1 {
		display: -webkit-box;
		overflow: hidden;
		color: var(--party-primary-ink);
		font-size: 28px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}
	.buzzed {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 18px;
		text-align: center;
	}
	h2 {
		font-size: 34px;
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.verdict {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.verdict .phone-action {
		height: 112px;
		flex-direction: column;
		gap: 6px;
	}
	.verdict svg {
		width: 34px;
		height: 34px;
		stroke-width: 3.2;
	}
	.wrong {
		background: var(--party-danger);
		color: var(--party-on-danger);
	}
	.answers {
		display: flex;
		min-height: 68px;
		flex: 1;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
	}
	.answers li {
		display: flex;
		min-height: 66px;
		flex-shrink: 0;
		align-items: center;
		gap: 10px;
		border-radius: 18px;
		background: var(--party-surface);
		padding: 8px 10px 8px 12px;
	}
	.value {
		min-width: 0;
		flex: 1;
		font-family: var(--font-body);
		font-size: 18px;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
		text-align: left;
	}
	.mark {
		display: grid;
		width: 48px;
		height: 48px;
		flex-shrink: 0;
		border-radius: 14px;
		background: var(--party-muted-control);
		place-items: center;
	}
	.mark:disabled {
		cursor: default;
		opacity: 0.45;
	}
	.mark.on {
		opacity: 1;
	}
	.no.on {
		background: var(--party-danger);
		color: var(--party-on-danger);
	}
	.yes.on {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.who {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.who ul {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.waiting {
		opacity: 0.3;
	}
	.who b {
		font-family: var(--font-display);
		font-size: 20px;
		white-space: nowrap;
	}
	.media {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 10px;
		border-radius: 22px;
		background: var(--party-surface);
		padding: 10px 18px 10px 12px;
	}
	.media button {
		display: grid;
		width: 48px;
		height: 48px;
		flex-shrink: 0;
		border-radius: 50%;
		place-items: center;
	}
	.media .play {
		background: var(--party-muted-control);
	}
	.media input {
		min-width: 0;
		height: 40px;
		flex: 1;
		accent-color: var(--party-primary-ink);
	}
	.space {
		flex: 1;
	}
	.tools {
		display: flex;
		flex-shrink: 0;
		gap: 8px;
	}
	.tools button {
		display: flex;
		height: 72px;
		min-width: 0;
		flex: 1 1 0;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border-radius: 18px;
		background: var(--party-surface);
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
		line-height: 1.1;
	}
	.tools button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	.tools [aria-pressed='true'] {
		box-shadow: inset 0 0 0 2px var(--party-primary-ink);
	}
	svg {
		width: 24px;
		height: 24px;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.primary {
		height: 80px;
		font-size: 26px;
	}
</style>
