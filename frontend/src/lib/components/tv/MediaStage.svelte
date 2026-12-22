<script lang="ts">
	import ImageQuestionMedia from '#lib/components/ImageQuestionMedia.svelte';
	import VideoQuestionMedia from '#lib/components/VideoQuestionMedia.svelte';
	import StepBodyMarkdown from '#lib/components/markdown/StepBodyMarkdown.svelte';
	import { messages } from '#lib/i18n.js';
	import { formatPointsLabel } from '#lib/reveal-format.js';
	import { fitText } from '#lib/stage/fit-text.js';
	import type { Snippet } from 'svelte';
	import type { ResultItem } from './ResultTray.svelte';
	import RevealNote from './RevealNote.svelte';
	import PlayerFace from './PlayerFace.svelte';
	import TimerRing from './TimerRing.svelte';

	let {
		step,
		where = '',
		seconds,
		paused = false,
		pill = '',
		answer = '',
		note = '',
		plate,
		results,
		summary = { count: '', text: '' },
		bottom,
		pauseMedia = false,
		resumeMedia = false
	}: {
		step: RuntimeStepState;
		where?: string;
		seconds?: number;
		paused?: boolean;
		pill?: string;
		answer?: string;
		note?: string;
		/** Sits on the picture's lower left corner, like the answer does. */
		plate?: Snippet;
		results?: ResultItem[];
		summary?: { count: string; text: string };
		bottom?: Snippet;
		pauseMedia?: boolean;
		resumeMedia?: boolean;
	} = $props();

	let ratio = $state(3 / 2);
	const video = $derived(step.media?.type_ === 'video');
	// Until the picture is revealed even a blurred backdrop would give it away.
	const backdrop = $derived(
		step.media?.type_ === 'image' &&
			(!step.media.reveal || step.media.reveal === 'none' || step.media.reveal_state === 'revealed')
	);
	const crowd = $derived((results?.length ?? 0) > 6);
	const half = $derived(Math.ceil((results?.length ?? 0) / 2));
	const titleSize = $derived(
		fitText([step.title], { width: 1240, height: 130, maxLines: 2 }, [60, 52, 46, 40, 34])
	);
	const answerSize = $derived(
		fitText(
			[answer],
			// With a note below it the answer stays on one line, to leave the picture in view.
			{ width: 900, height: 330, maxLines: note ? 1 : 3 },
			[104, 88, 72, 60, 48, 40]
		)
	);
</script>

<div class="media-stage" class:video>
	{#if backdrop}
		<div class="backdrop" style:background-image={`url("${encodeURI(step.media!.src)}")`}></div>
	{/if}
	<div class="area">
		<div class="frame" style:--ratio={ratio}>
			{#if video}
				<VideoQuestionMedia
					{step}
					stageVariant
					volume={step.media?.type_ === 'video' ? (step.media.volume ?? 1) : 1}
					shouldPauseMedia={pauseMedia}
					shouldResumePausedMedia={resumeMedia}
				/>
			{:else}
				<ImageQuestionMedia {step} stageVariant onratio={(value) => (ratio = value)} />
			{/if}
			{#if answer || plate || note}
				<div class="plate" class:noted={note} class:crowd>
					{#if answer}
						<p class="answer" data-answer style:font-size={`${answerSize}px`}>{answer}</p>
					{:else}
						{@render plate?.()}
					{/if}
					<RevealNote text={note} width={980} lines={4} />
				</div>
			{/if}
		</div>
		{#if crowd && results}
			{#each [results.slice(0, half), results.slice(half)] as side, index (index)}
				<ul class="side" class:end={index === 1}>
					{#each side as item (item.player.id)}{@render result(item, 64)}{/each}
				</ul>
			{/each}
		{/if}
	</div>

	<header>
		<div class="title">
			<h1 style:font-size={`${titleSize}px`}>{step.title}</h1>
			{#if step.body}
				<div class="body"><StepBodyMarkdown source={step.body} stageVariant /></div>
			{/if}
		</div>
		<div class="status">
			{#if where}<p class="where">{where}</p>{/if}
			{#if pill}
				<p class="pill">{pill}</p>
			{:else if seconds !== undefined}
				<TimerRing {seconds} total={step.timer.seconds} {paused} size={88} />
			{/if}
		</div>
	</header>

	<footer>
		{#if results && !crowd}
			<ul class="row">
				{#each results as item (item.player.id)}{@render result(item, 60)}{/each}
			</ul>
		{:else}
			{#if summary.text}
				<p class="summary">
					{#if summary.count}<b>{summary.count}</b>{/if}
					{summary.text}
				</p>
			{/if}
			{@render bottom?.()}
		{/if}
	</footer>
</div>

{#snippet result(item: ResultItem, size: number)}
	<li data-player-id={item.player.id} aria-label={item.player.name}>
		<PlayerFace player={item.player} {size} />
		<div>
			<p
				class="points"
				class:scored={(item.points ?? 0) > 0}
				class:lost={(item.points ?? 0) < 0}
				title={$messages.common.pointsWord}
			>
				{item.points === null ? '…' : formatPointsLabel(item.points)}
			</p>
			<p class="said">{item.sub ?? item.player.name}</p>
		</div>
	</li>
{/snippet}

<style>
	/* The picture sits in a dark room in both colour modes. */
	.media-stage {
		--party-ink: var(--party-media-ink);
		--party-subtle: var(--party-media-subtle);
		--party-surface: var(--party-media-surface);
		--party-border: var(--party-media-border);
		--party-bg-a: var(--party-media-bg);
		--party-primary-ink: var(--party-primary);
		position: absolute;
		inset: 0;
		display: grid;
		overflow: hidden;
		background: var(--party-media-bg);
		color: var(--party-ink);
		grid-template-rows: auto minmax(0, 1fr) 96px;
	}
	.backdrop {
		position: absolute;
		inset: -60px;
		background-position: center;
		background-size: cover;
		filter: blur(48px) brightness(0.42) saturate(1.15);
		animation: backdrop-in 800ms ease both;
	}
	header,
	footer {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 40px;
		background: color-mix(in srgb, var(--party-media-deep) 55%, transparent);
		padding: 0 64px;
	}
	header {
		min-height: 112px;
		grid-row: 1;
	}
	footer {
		grid-row: 3;
	}
	.area {
		position: relative;
		display: grid;
		min-height: 0;
		container-type: size;
		grid-row: 2;
		place-items: center;
	}
	.frame {
		position: relative;
		width: min(100cqw, 100cqh * var(--ratio));
		aspect-ratio: var(--ratio);
		border-radius: 20px;
	}
	/* Video fills the screen; the text lies on it. */
	.video .area {
		position: absolute;
		inset: 0;
	}
	.video .frame {
		width: 100%;
		height: 100%;
		border-radius: 0;
		aspect-ratio: auto;
	}
	.video :global(.youtube-frame) {
		border-radius: 0;
	}
	.video header,
	.video footer {
		pointer-events: none;
	}
	.video header {
		padding-block: 24px 90px;
		background: linear-gradient(
			color-mix(in srgb, var(--party-media-deep) 88%, transparent),
			transparent
		);
	}
	.video footer {
		height: 170px;
		align-self: end;
		align-items: flex-end;
		padding-bottom: 24px;
		background: linear-gradient(
			transparent,
			color-mix(in srgb, var(--party-media-deep) 88%, transparent)
		);
	}
	.title {
		min-width: 0;
		padding-block: 12px;
	}
	h1 {
		font-weight: 700;
		line-height: 1.12;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.body {
		max-height: 220px;
		overflow: hidden;
		color: var(--party-subtle);
	}
	.status {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 36px;
	}
	.where {
		color: var(--party-subtle);
		font-size: 28px;
		font-weight: 500;
	}
	.pill {
		border-radius: 999px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		padding: 8px 22px;
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 700;
	}
	.plate {
		position: absolute;
		bottom: 24px;
		left: 24px;
		max-width: min(1100px, calc(100% - 48px));
		border-radius: 28px;
		background: color-mix(in srgb, var(--party-media-bg) 92%, transparent);
		padding: 16px 40px 20px;
		animation: plate-in 460ms cubic-bezier(0.2, 0.9, 0.2, 1.15) both;
		transform-origin: 0 100%;
	}
	/* A note is wide and low rather than tall, so it may reach past a narrow picture. */
	.noted {
		display: grid;
		width: max-content;
		max-width: min(1100px, 50cqw + 50% - 48px);
		gap: 12px;
	}
	.noted.crowd {
		max-width: min(1100px, 50cqw + 50% - 344px);
	}
	.video .plate {
		bottom: 150px;
		left: 64px;
	}
	.answer {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.summary {
		font-size: 32px;
		font-weight: 600;
	}
	b {
		color: var(--party-primary-ink);
		font-weight: inherit;
	}
	ul {
		display: flex;
	}
	.row {
		width: 100%;
		justify-content: space-between;
		gap: 24px;
	}
	li {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 14px;
	}
	li > div {
		min-width: 0;
	}
	.points {
		color: var(--party-subtle);
		font-family: var(--font-display);
		font-size: 32px;
		font-weight: 700;
		line-height: 1.1;
	}
	.scored {
		color: var(--party-primary-ink);
	}
	.lost {
		color: var(--party-media-danger);
	}
	.said {
		overflow: hidden;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.25;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.side {
		position: absolute;
		top: 20px;
		bottom: 20px;
		left: 10px;
		width: 286px;
		flex-direction: column;
		justify-content: space-around;
	}
	.side.end {
		right: 10px;
		left: auto;
	}
	.video .side {
		top: 150px;
		bottom: 130px;
	}
	.side li {
		height: 112px;
		flex-shrink: 1;
		border-radius: 22px;
		background: color-mix(in srgb, var(--party-media-bg) 86%, transparent);
		padding: 0 16px;
	}
	@keyframes plate-in {
		from {
			opacity: 0;
			transform: scale(0.8);
		}
	}
	@keyframes backdrop-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.plate,
		.backdrop {
			animation: none;
		}
	}
</style>
