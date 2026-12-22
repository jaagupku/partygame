<script lang="ts">
	import type { Snippet } from 'svelte';
	import AudioQuestionMedia from '#lib/components/AudioQuestionMedia.svelte';
	import { messages } from '#lib/i18n.js';

	let {
		media,
		pause = false,
		resume = false,
		slim = false,
		under
	}: {
		media: RuntimeAudioMediaState;
		pause?: boolean;
		resume?: boolean;
		/** One low row above the answer tiles. */
		slim?: boolean;
		/** Replaces the time line, e.g. with the answer. */
		under?: Snippet;
	} = $props();

	let currentTime = $state(0);
	let duration = $state(0);
	let paused = $state(true);
	const total = $derived(Number.isFinite(duration) ? duration : 0);
	const share = $derived(total ? currentTime / total : 0);
	const BARS = 58;
	const heights = Array.from(
		{ length: BARS },
		(_, i) => 0.13 + 0.87 * (0.25 + 0.75 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31 + 1)))
	);
	const clock = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
</script>

<div class="audio" class:slim>
	<!-- Clicking helps when the browser blocks sound until someone interacts with the page. -->
	<button
		type="button"
		class="wave"
		aria-label={paused ? $messages.tv.playSound : $messages.tv.pauseSound}
		onclick={() => (paused = !paused)}
	>
		{#each heights as height, i (i)}
			<i class:played={i < share * BARS} style:height={`${height * 100}%`}></i>
		{/each}
	</button>
	{#if under}
		{@render under()}
	{:else}
		<div class="time">
			{#if !slim}<div class="track"><div style:width={`${share * 100}%`}></div></div>{/if}
			<p>{clock(currentTime)} <span>/ {clock(total)}</span></p>
		</div>
	{/if}
	<AudioQuestionMedia
		src={media.src}
		loop={media.loop}
		volume={media.volume ?? 1}
		shouldPauseMedia={pause}
		shouldResumePausedMedia={resume}
		playbackRevision={media.playback_revision ?? 0}
		controls={false}
		bind:currentTime
		bind:duration
		bind:paused
	/>
</div>

<style>
	.audio {
		display: flex;
		width: 100%;
		min-height: 0;
		flex-direction: column;
		justify-content: center;
		gap: 40px;
	}
	.wave {
		display: flex;
		height: 250px;
		min-width: 0;
		align-items: center;
		justify-content: space-between;
	}
	i {
		width: 10px;
		flex-shrink: 0;
		border-radius: 999px;
		background: color-mix(in srgb, var(--party-subtle) 40%, var(--party-surface));
	}
	.played {
		background: var(--party-primary-ink);
	}
	.time {
		display: flex;
		align-items: center;
		gap: 32px;
	}
	.track {
		height: 14px;
		flex: 1;
		overflow: hidden;
		border-radius: 999px;
		background: var(--party-border);
	}
	.track div {
		height: 100%;
		border-radius: 999px;
		background: var(--party-primary-ink);
	}
	p {
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	span {
		color: var(--party-subtle);
	}
	.slim {
		height: 96px;
		flex-shrink: 0;
		flex-direction: row;
		align-items: center;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 0 32px;
	}
	.slim .wave {
		height: 64px;
		flex: 1;
	}
</style>
