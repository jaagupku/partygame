<script lang="ts">
	import StepBodyMarkdown from '#lib/components/markdown/StepBodyMarkdown.svelte';
	import { fitText } from '#lib/stage/fit-text.js';
	import PlayerFace from './PlayerFace.svelte';
	import RevealNote from './RevealNote.svelte';

	let {
		title,
		kicker = '',
		body = '',
		hint = '',
		answerable = false,
		answer = '',
		hasNote = false,
		note = '',
		shown
	}: {
		title: string;
		kicker?: string;
		body?: string;
		hint?: string;
		/** Keeps room for the answer, so the question stays put when it appears. */
		answerable?: boolean;
		answer?: string;
		/** Keeps room for the note as well. */
		hasNote?: boolean;
		note?: string;
		/** One player's answer that the host shows before the reveal. */
		shown?: { player: Player; text: string };
	} = $props();
	const size = $derived(
		fitText(
			[title],
			{ width: 1640, height: (body ? 300 : 460) - (hasNote ? 100 : 0), maxLines: body ? 3 : 4 },
			[128, 112, 96, 84, 72, 60, 48]
		)
	);
	const answerSize = $derived(
		fitText([answer], { width: 1500, height: 170, maxLines: 2 }, [112, 96, 80, 64, 52, 44, 36])
	);
	const shownSize = $derived(
		fitText(
			[shown?.text ?? ''],
			{ width: 1480, height: 140, maxLines: 3 },
			[84, 72, 60, 52, 44, 36]
		)
	);
</script>

<div class="board">
	<div class="question">
		{#if kicker}<p class="kicker">{kicker}</p>{/if}
		<h1 style:font-size={`${size}px`}>{title}</h1>
		{#if body}<div class="body"><StepBodyMarkdown source={body} stageVariant /></div>{/if}
	</div>
	{#if answerable}
		<div class="slot">
			{#if answer}
				<p class="answer" data-answer style:font-size={`${answerSize}px`}>{answer}</p>
			{:else if note}
				<div class="note"><RevealNote text={note} width={1500} lines={3} /></div>
			{:else if shown}
				{#key shown.player.id}
					<div class="shown" data-shown={shown.player.id}>
						<PlayerFace player={shown.player} size={140} />
						<div>
							<p class="who">{shown.player.name}</p>
							<p class="said" style:font-size={`${shownSize}px`}>{shown.text}</p>
						</div>
					</div>
				{/key}
			{:else if hint}
				<p class="hint">{hint}</p>
			{/if}
		</div>
		{#if hasNote}<div class="note">
				<RevealNote text={answer ? note : ''} width={1500} reserve />
			</div>{/if}
	{/if}
</div>

<style>
	.board {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	.question {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 36px;
		text-align: center;
	}
	.kicker {
		color: var(--party-primary-ink);
		font-size: 32px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	h1 {
		max-width: 1700px;
		font-weight: 700;
		line-height: 1.08;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.body {
		max-width: 1500px;
		min-height: 0;
		overflow: hidden;
		color: var(--party-subtle);
	}
	.body :global(:is(ul, ol)) {
		width: fit-content;
		margin-inline: auto;
		text-align: left;
	}
	.slot {
		display: grid;
		height: 230px;
		flex-shrink: 0;
		place-items: center;
	}
	.note {
		width: 1540px;
		flex-shrink: 0;
		align-self: center;
		text-align: center;
	}
	.answer {
		max-width: 1700px;
		border-radius: 36px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		padding: 18px 64px 24px;
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
		text-align: center;
		animation: answer-in 460ms cubic-bezier(0.2, 0.9, 0.2, 1.15) both;
	}
	.shown {
		display: flex;
		max-width: 100%;
		align-items: center;
		gap: 36px;
		border-radius: 36px;
		background: var(--party-surface);
		box-shadow: inset 0 0 0 4px var(--party-primary-ink);
		padding: 20px 64px 20px 36px;
		animation: answer-in 460ms cubic-bezier(0.2, 0.9, 0.2, 1.15) both;
	}
	.shown > div {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 6px;
	}
	.who {
		color: var(--party-subtle);
		font-size: 36px;
		font-weight: 600;
		line-height: 1.1;
	}
	.said {
		display: -webkit-box;
		overflow: hidden;
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
	.hint {
		color: var(--party-subtle);
		font-size: 40px;
		font-weight: 600;
	}
	@keyframes answer-in {
		from {
			opacity: 0;
			transform: scale(0.8);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.answer,
		.shown {
			animation: none;
		}
	}
</style>
