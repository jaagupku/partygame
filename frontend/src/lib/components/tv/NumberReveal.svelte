<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { fitText } from '#lib/stage/fit-text.js';
	import { lineScale, placeOnLine } from '#lib/stage/number-line.js';
	import { formatPointsLabel } from '#lib/reveal-format.js';
	import RevealNote from './RevealNote.svelte';
	import PlayerFace from './PlayerFace.svelte';

	export type NumberGuess = { player: Player; value: number | null; points: number | null };
	let {
		title,
		answer,
		note = '',
		guesses,
		closest = false,
		format
	}: {
		title: string;
		answer: number;
		/** Takes the place of the rule, beside the answer. */
		note?: string;
		/** Best first. */
		guesses: NumberGuess[];
		closest?: boolean;
		format: (value: number) => string;
	} = $props();

	const answered = $derived(
		guesses.filter((guess): guess is NumberGuess & { value: number } => guess.value !== null)
	);
	const values = $derived([answer, ...answered.map((guess) => guess.value)]);
	const scale = $derived(lineScale(values, 8, values.every(Number.isInteger)));
	const players = $derived(new Map(guesses.map((guess) => [guess.player.id, guess.player])));
	const placed = $derived(
		placeOnLine(
			answered.map((guess) => ({ id: guess.player.id, value: guess.value })),
			scale,
			{ gap: 5 }
		)
	);
	const answerX = $derived(((answer - scale.min) / (scale.max - scale.min)) * 100);
	const cards = $derived(guesses.slice(0, 12));
	const crowd = $derived(cards.length > 6);
	const noteWidth = $derived(Math.max(400, 1720 - format(answer).length * 82));
	const titleSize = $derived(
		fitText([title], { width: 1700, height: 100, maxLines: 1 }, [44, 40, 36, 32, 28])
	);
</script>

<div class="top" class:noted={note}>
	<div>
		<p class="question" style:font-size={`${titleSize}px`}>{title}</p>
		<p class="answer" data-answer>{format(answer)}</p>
	</div>
	{#if note}
		<div class="note"><RevealNote text={note} width={noteWidth} lines={3} /></div>
	{:else if closest}<p class="rule">{$messages.tv.closestWins}</p>{/if}
</div>

<div class="line" aria-hidden="true">
	<div class="axis"></div>
	{#each scale.ticks as tick (tick)}
		{@const x = ((tick - scale.min) / (scale.max - scale.min)) * 100}
		<i style:left={`${x}%`}></i>
		<p class="tick" style:left={`${x}%`}>{format(tick)}</p>
	{/each}
	<div class="mark" style:left={`${answerX}%`}></div>
	<p class="mark-value" style:left={`${answerX}%`}>{format(answer)}</p>
	{#each placed as guess (guess.id)}
		<div class="guess" style:left={`${guess.x}%`} style:top={guess.lane ? '8px' : '118px'}>
			<p>{format(guess.value)}</p>
			<PlayerFace player={players.get(guess.id)!} size={68} />
		</div>
	{/each}
</div>

<ol class="cards" class:crowd style:--columns={crowd ? Math.ceil(cards.length / 2) : 6}>
	{#each cards as guess, index (guess.player.id)}
		<li class:best={index === 0 && guess.value !== null} data-player-id={guess.player.id}>
			<div class="who">
				<p class="rank">{index + 1}</p>
				<PlayerFace player={guess.player} size={crowd ? 60 : 68} />
			</div>
			<div class="details">
				<p class="name">{guess.player.name}</p>
				<p class="off">
					{guess.value === null
						? '–'
						: crowd
							? format(guess.value)
							: $messages.tv.offBy(format(Math.abs(guess.value - answer)))}
				</p>
			</div>
			<p class="points" class:scored={(guess.points ?? 0) > 0}>
				{guess.points === null ? '…' : formatPointsLabel(guess.points)}
			</p>
		</li>
	{/each}
</ol>

<style>
	.top {
		display: flex;
		flex-shrink: 0;
		align-items: flex-end;
		justify-content: space-between;
		gap: 40px;
	}
	.question {
		color: var(--party-subtle);
		line-height: 1.2;
	}
	.answer {
		margin-top: 8px;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 128px;
		font-weight: 700;
		line-height: 1;
	}
	/* The question keeps its whole line; only the answer shares one with the note. */
	.noted {
		display: grid;
		align-items: center;
		justify-content: start;
		gap: 8px 48px;
		grid-template-columns: auto minmax(0, 1fr);
	}
	.noted > div:first-child {
		display: contents;
	}
	.noted .question {
		grid-column: 1 / -1;
	}
	.noted .answer {
		margin-top: 0;
	}
	.rule {
		flex-shrink: 0;
		padding-bottom: 12px;
		color: var(--party-subtle);
		font-size: 30px;
		font-weight: 600;
	}
	.line {
		position: relative;
		height: 330px;
		flex-shrink: 0;
		margin: 0 48px;
	}
	.axis {
		position: absolute;
		top: 226px;
		right: 0;
		left: 0;
		height: 8px;
		border-radius: 999px;
		background: var(--party-border);
	}
	i {
		position: absolute;
		top: 218px;
		width: 4px;
		height: 24px;
		margin-left: -2px;
		background: color-mix(in srgb, var(--party-subtle) 55%, var(--party-bg-a));
	}
	.tick,
	.mark-value {
		position: absolute;
		width: 160px;
		margin-left: -80px;
		text-align: center;
	}
	.tick {
		top: 254px;
		color: var(--party-subtle);
		font-size: 26px;
	}
	.mark {
		position: absolute;
		top: 0;
		width: 6px;
		height: 244px;
		margin-left: -3px;
		border-radius: 999px;
		background: var(--party-primary-ink);
	}
	.mark-value {
		top: 290px;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
		line-height: 1;
	}
	.guess {
		position: absolute;
		display: flex;
		width: 120px;
		margin-left: -60px;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		line-height: 1.15;
	}
	.cards {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		gap: 20px;
	}
	li {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		border: 4px solid transparent;
		border-radius: 28px;
		background: var(--party-surface);
		padding: 16px;
		text-align: center;
	}
	.best {
		border-color: var(--party-primary-ink);
	}
	.who {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.rank {
		color: var(--party-subtle);
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
	}
	.details {
		width: 100%;
		min-width: 0;
	}
	.name {
		overflow: hidden;
		font-size: 32px;
		font-weight: 700;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.off {
		color: var(--party-subtle);
		font-size: 26px;
		line-height: 1.3;
	}
	.points {
		border-radius: 999px;
		background: var(--party-border);
		padding: 2px 18px;
		font-family: var(--font-display);
		font-size: 34px;
		font-weight: 700;
	}
	.scored {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.crowd {
		gap: 16px;
	}
	.crowd li {
		position: relative;
		flex-direction: row;
		gap: 12px;
		text-align: left;
	}
	.crowd .rank {
		display: none;
	}
	.crowd .points {
		position: absolute;
		top: 8px;
		right: 8px;
		padding: 0 12px;
		font-size: 26px;
	}
	.crowd .details {
		align-self: flex-end;
	}
	.crowd .name {
		font-size: 26px;
	}
</style>
