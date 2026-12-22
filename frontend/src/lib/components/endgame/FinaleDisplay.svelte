<script lang="ts">
	import CelebrationBackground from '#lib/components/endgame/CelebrationBackground.svelte';
	import DrawingGallery from '#lib/components/drawing/DrawingGallery.svelte';
	import PlayerFace from '#lib/components/tv/PlayerFace.svelte';
	import StandingsScreen from '#lib/components/tv/StandingsScreen.svelte';
	import TvTitle from '#lib/components/tv/TvTitle.svelte';
	import { avatarColor } from '#lib/avatar-presets.js';
	import { locale, messages } from '#lib/i18n.js';
	import { fitText } from '#lib/stage/fit-text.js';

	let {
		drawingGame,
		lobbyId = '',
		runId = '',
		endGame,
		playerMap,
		title = ''
	}: {
		drawingGame?: DrawingGameView;
		lobbyId?: string;
		runId?: string;
		endGame: EndGameState;
		playerMap: Map<string, Player>;
		title?: string;
	} = $props();

	const stage = $derived(endGame.sequence_stage || 'third_place');
	const number = $derived(new Intl.NumberFormat($locale));
	const STEPS = [
		{ place: 2, height: 330 },
		{ place: 1, height: 450 },
		{ place: 3, height: 230 }
	];
	const lowest = $derived(
		stage === 'third_place' ? 3 : stage === 'second_place' ? 2 : stage === 'first_place' ? 1 : 0
	);
	const podium = $derived(
		STEPS.map((step) => ({
			...step,
			entries: endGame.podium.filter((entry) => entry.place === step.place),
			shown: step.place >= lowest
		}))
	);

	type Face = Pick<Player, 'name' | 'avatar_kind' | 'avatar_preset_key' | 'avatar_url'>;
	const faceOf = (id: string): Face =>
		playerMap.get(id) ??
		endGame.final_standings.find((entry) => entry.player_id === id) ?? { name: id };
	const highlights = $derived.by(() => {
		const ids = endGame.highlight_card_ids;
		return ids?.length
			? ids
					.map((id) => endGame.stats_cards.find((card) => card.id === id))
					.filter((card): card is EndGameStatCard => Boolean(card))
					.slice(0, 3)
			: endGame.stats_cards.filter((card) => card.id !== 'most_wrong').slice(0, 3);
	});
	const statLabel = (card: EndGameStatCard) =>
		($messages.drawingMashup[card.id as 'drawing_votes'] as string | undefined) ??
		$messages.finale.statLabels[card.id as keyof typeof $messages.finale.statLabels] ??
		card.label;
	const statUnit = (card: EndGameStatCard) => {
		const unit = card.unit ?? (card.id === 'most_correct' ? 'answers' : '');
		return $messages.finale.statUnits[unit as keyof typeof $messages.finale.statUnits] ?? unit;
	};
	const amount = (card: EndGameStatCard) =>
		card.unit === 'seconds'
			? Number(card.value).toFixed(2)
			: card.unit === 'percent'
				? `${Number(card.value).toFixed(0)}%`
				: number.format(card.value);
	/** A reaction award shows the reaction itself, with the count below. */
	const statValue = (card: EndGameStatCard) => card.emoji ?? amount(card);
	const statCaption = (card: EndGameStatCard) => {
		if (card.emoji) return `${amount(card)} ${statUnit(card)}`;
		const [winner, ...others] = card.winner_player_ids;
		const correct = card.correct_counts?.[winner];
		const answers = card.answer_counts?.[winner];
		return !others.length && correct != null && answers != null
			? $messages.finale.accuracyDetail(correct, answers)
			: statUnit(card);
	};
	const statNames = (card: EndGameStatCard) =>
		card.winner_player_ids.map((id) => faceOf(id).name).join(', ') || $messages.finale.room;

	const rows = $derived(
		endGame.final_standings.map((entry) => ({
			id: entry.player_id,
			player: { ...entry, id: entry.player_id } as unknown as Player,
			score: entry.score,
			place: entry.place,
			gained: 0,
			rose: false
		}))
	);
</script>

{#if lowest}
	<div class="podium" data-finale={stage}>
		{#if stage === 'first_place'}<CelebrationBackground {stage} />{:else}
			<p class="kicker">{title}</p>
		{/if}
		<div class="steps">
			{#each podium as step (step.place)}
				{@const first = step.place === 1}
				{@const size = first ? 236 : 176}
				<div class="step" class:first data-place={step.place}>
					{#if step.shown && step.entries.length}
						<div class="winners">
							<div class="faces">
								{#each step.entries.slice(0, 4) as entry (entry.player_id)}
									<PlayerFace
										player={faceOf(entry.player_id)}
										size={step.entries.length > 1 ? size * 0.62 : size}
										ring={first}
									/>
								{/each}
							</div>
							<h2
								style:font-size={`${fitText(
									[step.entries.map((entry) => entry.name).join(', ')],
									{ width: 440, height: 170, maxLines: 2 },
									first ? [68, 56, 46, 38, 32] : [52, 44, 38, 32]
								)}px`}
							>
								{step.entries.map((entry) => entry.name).join(', ')}
							</h2>
						</div>
					{/if}
					<div
						class="pedestal"
						class:on={step.shown && step.entries.length > 0}
						style:height={`${step.height}px`}
						style:--tone={first ? 'var(--party-primary)' : avatarColor(step.entries[0]?.name ?? '')}
						style:--on={first ? 'var(--party-on-primary)' : 'var(--party-tile-ink)'}
					>
						<p class="place">{step.place}</p>
						{#if step.shown && step.entries.length}
							<p class="score">{number.format(step.entries[0].score)}</p>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
{:else if stage === 'stats'}
	<div class="stats" data-finale={stage}>
		<TvTitle title={$messages.tv.bestMoments} kicker={title} />
		<div class="cards" style:--columns={Math.max(1, highlights.length)}>
			{#each highlights as card, index (card.id)}
				{@const many = card.winner_player_ids.length}
				<article class="stat-card" style:animation-delay={`${index * 700}ms`}>
					<h2>{statLabel(card)}</h2>
					<div class="who">
						<div class="faces">
							{#each card.winner_player_ids.slice(0, 4) as id (id)}
								<PlayerFace player={faceOf(id)} size={many > 2 ? 110 : many === 2 ? 150 : 200} />
							{/each}
						</div>
						<p
							class="names"
							style:font-size={`${fitText([statNames(card)], { width: 480, height: 120, maxLines: 2 }, [48, 40, 34, 28])}px`}
						>
							{statNames(card)}
						</p>
					</div>
					<div>
						<p class="stat-value">{statValue(card)}</p>
						<p class="stat-unit">{statCaption(card)}</p>
					</div>
				</article>
			{:else}
				<p class="empty">{$messages.finale.noStatsYet}</p>
			{/each}
		</div>
	</div>
{:else}
	<div data-finale={stage}>
		<StandingsScreen
			title={$messages.tv.finalResults}
			kicker={title}
			{rows}
			aside={drawingGame?.gallery.length ? gallery : undefined}
		/>
	</div>
{/if}

{#snippet gallery()}
	<DrawingGallery items={drawingGame!.gallery} {lobbyId} {runId} language={drawingGame!.language} />
{/snippet}

<style>
	.podium,
	.stats {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
	}
	.kicker {
		position: relative;
		padding-top: 40px;
		color: var(--party-subtle);
		font-size: 28px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}
	.steps {
		position: relative;
		display: flex;
		flex: 1;
		align-items: flex-end;
		justify-content: center;
		gap: 24px;
	}
	.step {
		display: flex;
		width: 460px;
		flex-direction: column;
		align-items: center;
		gap: 24px;
	}
	.winners {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 24px;
		text-align: center;
		animation: rise 620ms cubic-bezier(0.2, 0.9, 0.2, 1.15) both;
	}
	.faces {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 24px;
	}
	h2 {
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.pedestal {
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		border-radius: 32px 32px 0 0;
		background: var(--party-surface);
		color: color-mix(in srgb, var(--party-subtle) 50%, var(--party-surface));
		padding-top: 28px;
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1;
		transition: background-color 400ms ease;
	}
	.pedestal.on {
		background: var(--tone);
		color: var(--on);
	}
	.place {
		font-size: 104px;
	}
	.score {
		font-size: 48px;
	}
	.first .place {
		font-size: 130px;
	}
	.first .score {
		font-size: 60px;
	}
	.stats {
		gap: 32px;
		padding: 40px 64px;
	}
	.cards {
		display: grid;
		min-height: 0;
		flex: 1;
		gap: 24px;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
	}
	.stat-card {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		border-radius: 32px;
		background: var(--party-surface);
		padding: 48px 40px;
		text-align: center;
		animation: rise 520ms cubic-bezier(0.2, 0.9, 0.2, 1.1) both;
	}
	.stat-card h2 {
		font-size: 48px;
	}
	.who {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 24px;
	}
	.names {
		font-weight: 700;
		line-height: 1.15;
	}
	.stat-value {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 136px;
		font-weight: 700;
		line-height: 1.1;
	}
	.stat-unit {
		margin-top: 20px;
		color: var(--party-subtle);
		font-size: 34px;
		font-weight: 600;
	}
	.empty {
		color: var(--party-subtle);
		font-size: 48px;
		place-self: center;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(80px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.winners,
		.stat-card {
			animation: none;
		}
	}
</style>
