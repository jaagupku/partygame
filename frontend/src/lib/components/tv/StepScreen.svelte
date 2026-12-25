<script lang="ts">
	import { DEFAULT_AVATAR_PRESET_KEY } from '#lib/avatar-presets.js';
	import { getDrawingVoteRubric } from '#lib/drawing-vote.js';
	import { locale, messages } from '#lib/i18n.js';
	import {
		buildRevealedOptionStates,
		formatPointsLabel,
		formatRevealValue
	} from '#lib/reveal-format.js';
	import AnswerFaces from './AnswerFaces.svelte';
	import AnswerTray from './AnswerTray.svelte';
	import ArtGrid from './ArtGrid.svelte';
	import ArtTile from './ArtTile.svelte';
	import AudioWave from './AudioWave.svelte';
	import BusyScreen from './BusyScreen.svelte';
	import BuzzerPanel from './BuzzerPanel.svelte';
	import ChoiceBoard from './ChoiceBoard.svelte';
	import LargeBody from './LargeBody.svelte';
	import ImageQuestionMedia from '#lib/components/ImageQuestionMedia.svelte';
	import MapBoard from './MapBoard.svelte';
	import MediaStage from './MediaStage.svelte';
	import MultiBoard from './MultiBoard.svelte';
	import NumberReveal, { type NumberGuess } from './NumberReveal.svelte';
	import OrderBoard from './OrderBoard.svelte';
	import PlayerFace from './PlayerFace.svelte';
	import ProductBoard from './ProductBoard.svelte';
	import QuestionBoard from './QuestionBoard.svelte';
	import RevealNote from './RevealNote.svelte';
	import ShownDrawing from './ShownDrawing.svelte';
	import ResultTray, { type ResultItem } from './ResultTray.svelte';
	import StepBodyMarkdown from '#lib/components/markdown/StepBodyMarkdown.svelte';
	import TvHeader from './TvHeader.svelte';
	import TvTitle from './TvTitle.svelte';
	import VideoQuestionMedia from '#lib/components/VideoQuestionMedia.svelte';
	import { fitText } from '#lib/stage/fit-text.js';
	import { optionLetter } from './options.js';
	import { productView } from './product-view.js';
	import {
		pickedBy,
		plainAnswer,
		playerAnswer,
		shownOrder,
		stepLayout,
		toList,
		toMapAnswer,
		toNumber,
		toPoint,
		type Waiting
	} from './step-view.js';

	let {
		step,
		round,
		displayPhase = 'question_active',
		paused = false,
		players = [],
		submittedIds = [],
		readyIds = [],
		waiting = { players: [] },
		buzzerActive = false,
		buzzedPlayerId,
		revealedAnswer,
		note = '',
		revealedSubmission,
		results = [],
		drawingItems = [],
		votedIds = [],
		hostless = false
	}: {
		step: RuntimeStepState;
		round?: RuntimeRoundState;
		displayPhase?: string;
		paused?: boolean;
		/** Everyone who plays, so not the host. */
		players?: Player[];
		submittedIds?: string[];
		/** Hostless product reveals: who has tapped Ready. */
		readyIds?: string[];
		waiting?: Waiting;
		buzzerActive?: boolean;
		buzzedPlayerId?: string;
		revealedAnswer?: RevealedAnswer;
		/** Extra text that comes with the answer. */
		note?: string;
		revealedSubmission?: RevealedSubmission;
		results?: StepResult[];
		drawingItems?: DrawingVoteItem[];
		votedIds?: string[];
		hostless?: boolean;
	} = $props();

	const reveal = $derived(displayPhase === 'answer_reveal');
	const voting = $derived(displayPhase === 'drawing_vote');
	const playerMap = $derived(new Map(players.map((player) => [player.id, player])));
	const answer = $derived(revealedAnswer?.value);
	const layout = $derived(stepLayout(step, reveal, answer));
	const noteText = $derived(reveal ? note : '');
	const hasNote = $derived(Boolean(step.has_reveal_note || noteText));
	const media = $derived(step.media);
	const buzzer = $derived(step.input_kind === 'buzzer');
	const buzzed = $derived(buzzedPlayerId ? playerMap.get(buzzedPlayerId) : undefined);
	const pauseMedia = $derived(Boolean(media?.paused) || (buzzer && !buzzerActive));
	const resumeMedia = $derived(Boolean(media) && !media?.paused && (!buzzer || buzzerActive));
	/** The question's text takes the place of the question mark. */
	const largeBody = $derived(
		step.body_large && layout === 'buzzer' && !media ? (step.body?.trim() ?? '') : ''
	);
	const number = $derived(
		new Intl.NumberFormat($locale, { maximumFractionDigits: 6, useGrouping: 'min2' })
	);
	const answerText = $derived.by(() => {
		if (!reveal || !plainAnswer(step, answer)) return '';
		const value = step.input_kind === 'number' ? toNumber(answer) : null;
		return value === null ? formatRevealValue(answer) : number.format(value);
	});
	// Only a reveal that follows the question counts up, never a reload or a look back.
	let askedId = $state<string>();
	$effect(() => {
		if (!reveal) askedId = step.id;
	});

	const seconds = $derived(
		reveal || !step.timer.seconds
			? undefined
			: Math.max(0, step.timer.remaining_seconds ?? step.timer.seconds)
	);
	const pill = $derived(
		reveal ? (layout === 'drawing' ? $messages.tv.results : $messages.tv.answerReveal) : ''
	);
	const roundTitle = $derived(round?.title?.trim() ?? '');
	const label = $derived(
		round && round.total > 1 ? $messages.gameplay.roundNumber(round.number) : ''
	);
	const kicker = $derived(roundTitle !== label ? roundTitle : '');
	const where = $derived(
		[
			label,
			round?.step_total && round.step_total > 1
				? $messages.tv.countOf(round.step_number ?? 1, round.step_total)
				: ''
		]
			.filter(Boolean)
			.join(' · ')
	);

	const product = $derived(
		layout === 'product' ? productView(step, reveal, $messages, $locale) : undefined
	);
	const mapAnswer = $derived(layout === 'map' && reveal ? toMapAnswer(answer) : null);
	const picks = $derived(pickedBy(results, playerMap));

	const spoken = (value: unknown): string => {
		if (value === null || value === undefined || value === '') return '–';
		if (step.input_kind === 'ordering') {
			const left = step.input_options.map((option, index) => ({ option, index }));
			return toList(value)
				.map((item) => {
					const at = left.findIndex((entry) => entry.option === item);
					return at < 0 ? '?' : optionLetter(left.splice(at, 1)[0].index);
				})
				.join(step.input_options.length > 6 ? '' : ' ');
		}
		return playerAnswer(step, value, $locale, mapAnswer?.correct_point);
	};
	const resultItems = $derived.by((): ResultItem[] => {
		if (!reveal) return [];
		if (product) {
			const showReady = hostless && waiting.action === 'ready';
			return product.results.flatMap((result) => {
				const player = playerMap.get(result.id);
				return player
					? [
							{
								player,
								points: result.points,
								sub: product.compare ? undefined : result.label,
								ready: showReady && readyIds.includes(result.id)
							}
						]
					: [];
			});
		}
		const named = ['radio', 'checkbox', 'buzzer', 'drawing'].includes(step.input_kind);
		return results
			.flatMap((result) => {
				const player = playerMap.get(result.player_id);
				if (!player) return [];
				const missing = layout === 'map' && !toPoint(result.value);
				return [
					{
						player,
						points: result.points,
						sub: missing ? $messages.tv.noPin : named ? undefined : spoken(result.value)
					}
				];
			})
			.toSorted((a, b) => (b.points ?? 0) - (a.points ?? 0));
	});
	/** The buzz that scored. */
	const accepted = $derived(
		reveal && buzzer
			? resultItems.find((item) => item.player.id === buzzedPlayerId && (item.points ?? 0) > 0)
			: undefined
	);
	/** What the answer, or the tick for a right buzz, and the note leave for the large text. */
	const largeBodyHeight = $derived(
		400 - (answerText ? 160 : accepted ? 170 : 0) - (noteText ? 130 : 0)
	);
	const largeAnswerSize = $derived(
		fitText([answerText], { width: 860, height: 130, maxLines: 2 }, [96, 80, 64, 52, 44])
	);
	const rightCount = $derived(resultItems.filter((item) => (item.points ?? 0) > 0).length);
	const resultLead = $derived.by(() => {
		if (layout === 'map') return { count: '', text: $messages.tv.closestPin };
		if (layout === 'product' && !product?.compare)
			return { count: '', text: $messages.tv.closestWins };
		if (buzzer || step.input_kind === 'checkbox' || step.evaluation_type === 'none')
			return { count: '', text: $messages.tv.thisQuestion };
		return {
			count: $messages.tv.countOf(rightCount, resultItems.length),
			text: $messages.tv.gotItRight
		};
	});
	const numberGuesses = $derived.by((): NumberGuess[] => {
		const target = toNumber(answer);
		if (layout !== 'number' || target === null) return [];
		const distance = (guess: NumberGuess) =>
			guess.value === null ? Infinity : Math.abs(guess.value - target);
		return results
			.flatMap((result) => {
				const player = playerMap.get(result.player_id);
				return player ? [{ player, value: toNumber(result.value), points: result.points }] : [];
			})
			.toSorted((a, b) => distance(a) - distance(b) || (b.points ?? 0) - (a.points ?? 0));
	});

	const answering = $derived(step.input_kind !== 'none' && !buzzer);
	const tray = $derived.by(() => {
		if (voting) {
			const voters = players.filter((player) => submittedIds.includes(player.id));
			return {
				count: $messages.tv.countOf(votedIds.length, voters.length),
				text: $messages.tv.voted,
				done: votedIds
			};
		}
		if (buzzer) {
			return {
				count: buzzed?.name ?? '',
				text: buzzed
					? $messages.tv.answersOutLoud
					: buzzerActive
						? $messages.tv.nobodyBuzzed
						: $messages.tv.buzzersClosed,
				done: buzzed ? [buzzed.id] : []
			};
		}
		if (!answering) {
			const starter = waiting.action === 'continue' ? waiting.players[0] : undefined;
			return starter
				? {
						count: '',
						text: $messages.gameplay.waitingActions.continue(starter.name),
						done: players.filter((p) => p.id !== starter.id).map((p) => p.id)
					}
				: null;
		}
		const done = submittedIds.filter((id) => playerMap.has(id));
		return {
			count: $messages.tv.countOf(done.length, players.length),
			text: $messages.tv.answered,
			done
		};
	});
	const hint = $derived(
		step.input_kind === 'number' && step.slider_min != null && step.slider_max != null
			? $messages.tv.range(number.format(step.slider_min), number.format(step.slider_max))
			: ''
	);
	const shown = $derived.by(() => {
		if (reveal || !revealedSubmission) return undefined;
		const player = playerMap.get(revealedSubmission.player_id);
		if (!player) return undefined;
		const { value } = revealedSubmission;
		// Drawings and pins are shown themselves, not as text.
		const text = layout === 'drawing' || (layout === 'map' && toPoint(value)) ? '' : spoken(value);
		return { player, text, value };
	});
	const shownDrawing = $derived(layout === 'drawing' && !voting ? shown : undefined);
	const shownBelow = $derived(shown && layout !== 'question' && layout !== 'drawing');
	const visual = $derived(media?.type_ === 'image' || media?.type_ === 'video');
	const mapMarkers = $derived(
		(layout !== 'map'
			? []
			: shown
				? [{ player_id: shown.player.id, value: shown.value }]
				: results
		).flatMap((result) => {
			const player = playerMap.get(result.player_id);
			const point = toPoint(result.value);
			return player && point
				? [
						{
							id: player.id,
							name: player.name,
							point,
							avatarKind: player.avatar_kind ?? ('preset' as const),
							avatarPresetKey: player.avatar_preset_key ?? DEFAULT_AVATAR_PRESET_KEY,
							avatarUrl: player.avatar_url ?? null
						}
					]
				: [];
		})
	);
	const mostVotes = $derived(Math.max(0, ...drawingItems.map((item) => item.vote_count)));
</script>

{#if layout === 'media'}
	<MediaStage
		{step}
		{where}
		{seconds}
		{paused}
		{pill}
		answer={answerText}
		note={noteText}
		results={reveal && step.input_kind !== 'none' ? resultItems : undefined}
		summary={reveal ? resultLead : { count: tray?.count ?? '', text: tray?.text ?? '' }}
		plate={shown ? submission : buzzed ? buzzedPlate : undefined}
		{bottom}
		{pauseMedia}
		{resumeMedia}
	/>
{:else}
	<div
		class="screen"
		class:tight={layout === 'number' || layout === 'drawing'}
		data-layout={layout}
	>
		<TvHeader
			{label}
			number={round?.step_number}
			total={round?.step_total}
			seconds={layout === 'drawing' && !voting && !shownDrawing ? undefined : seconds}
			duration={step.timer.seconds}
			{paused}
			{pill}
			aside={voting ? voters : undefined}
		/>

		{#if layout === 'options' || layout === 'order'}
			<div class="titled">
				<TvTitle title={step.title} {kicker} />
				{#if step.body && !visual}
					<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>
				{/if}
				{#if !visual && hasNote}
					<div class="note"><RevealNote text={noteText} width={1740} reserve /></div>
				{/if}
			</div>
			{#if media?.type_ === 'audio'}
				<AudioWave {media} pause={pauseMedia} resume={resumeMedia} slim />
			{/if}
			<div class="split" class:visual>
				{#if visual}
					<div class="aside">
						{#if step.body}
							<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>
						{/if}
						<div class="picture">
							{#if media?.type_ === 'video'}
								<VideoQuestionMedia
									{step}
									stageVariant
									volume={media.volume ?? 1}
									shouldPauseMedia={pauseMedia}
									shouldResumePausedMedia={resumeMedia}
								/>
							{:else}
								<ImageQuestionMedia {step} stageVariant />
							{/if}
						</div>
						<RevealNote text={noteText} width={920} lines={4} />
					</div>
				{/if}
				<div class="tiles">
					{#if layout === 'order'}
						<OrderBoard
							options={step.input_options}
							order={shownOrder(step.input_options, answer, reveal)}
							{reveal}
							narrow={visual}
						/>
					{:else if step.input_kind === 'checkbox'}
						<MultiBoard
							options={buildRevealedOptionStates(step, revealedAnswer)}
							{reveal}
							{picks}
							narrow={visual}
						/>
					{:else}
						<ChoiceBoard
							options={step.input_options}
							{reveal}
							correct={reveal ? String(answer ?? '') : undefined}
							points={step.evaluation_points}
							{picks}
							narrow={visual}
						/>
					{/if}
				</div>
			</div>
		{:else if layout === 'number'}
			<NumberReveal
				title={step.title}
				answer={toNumber(answer) ?? 0}
				note={noteText}
				guesses={numberGuesses}
				closest={step.evaluation_type === 'closest_number'}
				format={number.format}
			/>
		{:else if layout === 'map'}
			<MapBoard
				{step}
				{kicker}
				{reveal}
				{hasNote}
				note={noteText}
				answer={mapAnswer}
				markers={mapMarkers}
			/>
		{:else if layout === 'product' && product}
			<ProductBoard view={product} players={playerMap} animate={askedId === step.id} />
		{:else if layout === 'drawing'}
			{#if voting || reveal}
				<TvTitle
					title={getDrawingVoteRubric(step) || step.title}
					kicker={getDrawingVoteRubric(step) ? step.title : ''}
					sizes={[64, 56, 48, 40]}
				/>
				{#if hasNote}<RevealNote text={noteText} width={1740} reserve />{/if}
				<ArtGrid items={drawingItems}>
					{#snippet children(item, index)}
						<ArtTile
							id={item.id}
							drawing={item.value}
							letter={optionLetter(index)}
							artist={reveal ? playerMap.get(item.player_id ?? '') : undefined}
							artistName={reveal ? (item.player_name ?? item.label) : ''}
							points={reveal ? formatPointsLabel(item.points_awarded) : undefined}
							win={reveal && mostVotes > 0 && item.vote_count === mostVotes}
							animate={voting}
							replayKey={`${displayPhase}:${item.id}`}
							corner={reveal ? votes : undefined}
						/>
						{#snippet votes()}
							<p class="votes">
								{$messages.drawingMashup.voteCount(item.vote_count)}
							</p>
						{/snippet}
					{/snippet}
				</ArtGrid>
			{:else if shownDrawing}
				<ShownDrawing
					title={step.title}
					drawing={shownDrawing.value}
					player={shownDrawing.player}
				/>
			{:else}
				<BusyScreen title={step.title} {seconds} total={step.timer.seconds} {paused}>
					{#if step.body}
						<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>
					{/if}
				</BusyScreen>
			{/if}
		{:else if layout === 'buzzer'}
			<div class="titled">
				<TvTitle title={step.title} {kicker} />
				{#if step.body && !largeBody}
					<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>
				{/if}
			</div>
			<div class="sound">
				<div class="panel" class:clue={largeBody}>
					{#if largeBody}
						<LargeBody source={largeBody} width={900} height={largeBodyHeight} />
					{/if}
					{#if media?.type_ === 'audio'}
						<AudioWave
							{media}
							pause={pauseMedia}
							resume={resumeMedia}
							under={answerText ? spokenAnswer : undefined}
						/>
					{:else if answerText}
						{@render spokenAnswer()}
					{:else if accepted}
						{@render check()}
					{:else if !largeBody}
						<p class="unknown">?</p>
					{/if}
					<RevealNote text={noteText} width={860} lines={largeBody ? 2 : 4} />
				</div>
				{#if buzzer}
					<BuzzerPanel active={buzzerActive} {buzzed} results={reveal ? resultItems : undefined} />
				{/if}
			</div>
		{:else}
			<QuestionBoard
				title={step.title}
				{kicker}
				body={step.body}
				{hint}
				answerable={answering}
				answer={answerText}
				{hasNote}
				note={noteText}
				{shown}
			/>
		{/if}

		{#if reveal && layout !== 'number' && layout !== 'drawing' && resultItems.length && (answering || buzzer)}
			<ResultTray
				{...resultLead}
				items={resultItems}
				late={Boolean(product && !product.compare) && askedId === step.id}
			/>
		{:else if shownBelow}
			<div class="shown">{@render submission()}</div>
		{:else if !reveal && !voting && tray}
			<AnswerTray
				count={tray.count}
				text={tray.text}
				{players}
				done={tray.done}
				waiting={waiting.players}
				action={waiting.action}
			/>
		{/if}
	</div>
{/if}

{#snippet spokenAnswer()}
	<p
		class="spoken"
		class:long={answerText.length > 22}
		style:font-size={largeBody ? `${largeAnswerSize}px` : undefined}
		data-answer
	>
		{answerText}
	</p>
{/snippet}

{#snippet submission()}
	{#if shown}
		<div class="submission">
			<PlayerFace player={shown.player} size={72} />
			<p>{shown.player.name}</p>
			{#if shown.text}<strong>{shown.text}</strong>{/if}
		</div>
	{/if}
{/snippet}

{#snippet buzzedPlate()}
	{#if buzzed}
		<div class="submission" data-buzzed={buzzed.id}>
			<PlayerFace player={buzzed} size={96} />
			<strong>{buzzed.name}</strong>
			{#if accepted}
				{@render check()}
				<strong>{formatPointsLabel(accepted.points ?? 0)}</strong>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet check()}
	<svg class="check" viewBox="0 0 24 24" aria-hidden="true" data-accepted>
		<path d="M4 12.5l5 5L20 6.5" />
	</svg>
{/snippet}

{#snippet voters()}
	{#if tray}
		<AnswerFaces
			players={players.filter((player) => submittedIds.includes(player.id))}
			done={tray.done}
			waiting={waiting.players}
			action={waiting.action}
			size={56}
		/>
	{/if}
{/snippet}

{#snippet bottom()}
	{#if !reveal && tray}
		<AnswerFaces
			{players}
			done={tray.done}
			waiting={waiting.players}
			action={waiting.action}
			size={60}
		/>
	{/if}
{/snippet}

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 40px;
		padding: 24px 64px 40px;
	}
	.screen > :global(header) {
		margin-bottom: -16px;
	}
	.tight {
		gap: 28px;
	}
	.titled {
		flex-shrink: 0;
	}
	.body {
		max-height: 200px;
		overflow: hidden;
		color: var(--party-subtle);
	}
	.titled .body {
		margin-top: 16px;
	}
	.titled .note {
		margin-top: 20px;
	}
	.split {
		display: grid;
		min-height: 0;
		flex: 1;
		gap: 40px;
		grid-template-rows: minmax(0, 1fr);
	}
	.visual {
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
	}
	.aside {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 24px;
	}
	.aside .body {
		max-height: 60%;
		flex-shrink: 0;
	}
	.picture {
		min-height: 0;
		flex: 1;
		overflow: hidden;
		border-radius: 32px;
		background: var(--party-media-deep);
	}
	.tiles {
		min-width: 0;
		min-height: 0;
	}
	.sound {
		display: flex;
		min-height: 0;
		flex: 1;
		gap: 24px;
	}
	.panel {
		display: flex;
		min-width: 0;
		flex: 1.35 1 0;
		flex-direction: column;
		gap: 32px;
		align-items: center;
		justify-content: center;
		border-radius: 32px;
		background: var(--party-surface);
		padding: 48px;
	}
	.clue {
		gap: 24px;
		text-align: center;
	}
	.spoken {
		flex-shrink: 0;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 96px;
		font-weight: 700;
		line-height: 1.08;
		overflow-wrap: anywhere;
	}
	.long {
		font-size: 60px;
	}
	.unknown {
		color: var(--party-border);
		font-family: var(--font-display);
		font-size: 320px;
		font-weight: 700;
		line-height: 1;
	}
	.check {
		width: 300px;
		height: 300px;
		flex-shrink: 0;
		fill: none;
		stroke: var(--party-primary-ink);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2.8;
		animation: check-in 420ms cubic-bezier(0.2, 0.95, 0.25, 1.3) both;
	}
	.clue .check {
		width: 140px;
		height: 140px;
	}
	.submission .check {
		width: 64px;
		height: 64px;
	}
	@keyframes check-in {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.check {
			animation: none;
		}
	}
	.shown {
		display: flex;
		height: 112px;
		flex-shrink: 0;
		align-items: center;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 0 32px;
	}
	.submission {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 24px;
		font-size: 36px;
		font-weight: 600;
	}
	.submission strong {
		overflow: hidden;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 56px;
		line-height: 1.15;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.votes {
		color: var(--party-media-ink);
		padding: 4px 16px;
		font-size: 30px;
		font-weight: 700;
	}
</style>
