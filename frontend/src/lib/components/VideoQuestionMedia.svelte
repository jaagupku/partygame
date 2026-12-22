<script lang="ts">
	import { normalizedVolume } from '#lib/media/playback.js';
	import { getYouTubeMedia } from '#lib/media/youtube.js';
	import YouTubePlayer from '#lib/components/YouTubePlayer.svelte';

	interface VideoQuestionMediaProps {
		step: RuntimeStepState;
		stageVariant?: boolean;
		volume?: number;
		shouldPauseMedia?: boolean;
		shouldResumePausedMedia?: boolean;
	}

	let {
		step,
		stageVariant = false,
		volume = 1,
		shouldPauseMedia = false,
		shouldResumePausedMedia = false
	}: VideoQuestionMediaProps = $props();

	let videoElement = $state<HTMLVideoElement | null>(null);
	let shouldResumeMedia = $state(false);
	let lastAutoplayKey = $state('');
	let lastPlaybackKey = $state('');
	let lastPlaybackRevision = $state(0);

	/** The browser refused to start the video by itself, so someone has to press play. */
	let blocked = $state(false);

	const mediaKey = $derived(
		step.media?.type_ === 'video' ? `${step.id}:${step.media.src}:${step.media.loop}` : ''
	);

	const youtubeMedia = $derived.by(() => {
		if (step.media?.type_ !== 'video') {
			return null;
		}
		return getYouTubeMedia(step.media.src, {
			autoplay: !shouldPauseMedia,
			controls: false,
			loop: step.media.loop,
			origin: typeof window !== 'undefined' ? window.location.origin : undefined
		});
	});

	function markBlocked(error: unknown) {
		if (error instanceof DOMException && error.name === 'NotAllowedError') blocked = true;
	}

	$effect(() => {
		if (!videoElement) {
			return;
		}

		videoElement.volume = normalizedVolume(volume);

		const playbackRevision =
			step.media?.type_ === 'video' ? (step.media.playback_revision ?? 0) : 0;
		if (mediaKey !== lastPlaybackKey) {
			lastPlaybackKey = mediaKey;
			lastPlaybackRevision = playbackRevision;
		}
		if (playbackRevision > lastPlaybackRevision) {
			lastPlaybackRevision = playbackRevision;
			videoElement.currentTime = 0;
			shouldResumeMedia = false;
			videoElement.play().catch(markBlocked);
			return;
		}

		if (!shouldPauseMedia && mediaKey && mediaKey !== lastAutoplayKey) {
			lastAutoplayKey = mediaKey;
			videoElement.play().catch(markBlocked);
		}

		if (shouldPauseMedia) {
			if (!videoElement.paused) {
				shouldResumeMedia = true;
				videoElement.pause();
			}
			return;
		}

		if (!shouldResumePausedMedia) {
			shouldResumeMedia = false;
			return;
		}

		if (!shouldResumeMedia) {
			return;
		}

		videoElement
			.play()
			.then(() => {
				shouldResumeMedia = false;
			})
			.catch(() => {
				shouldResumeMedia = false;
			});
	});
</script>

{#if step.media?.type_ === 'video'}
	{#if youtubeMedia}
		<YouTubePlayer
			media={youtubeMedia}
			loop={step.media.loop}
			{stageVariant}
			{shouldPauseMedia}
			{shouldResumePausedMedia}
			playbackRevision={step.media.playback_revision ?? 0}
			hideTitleOverlay={step.media.hide_youtube_title ?? false}
			{volume}
		/>
	{:else}
		<video
			bind:this={videoElement}
			class={stageVariant ? 'block h-full w-full object-contain' : 'w-full rounded-xl'}
			autoplay={!shouldPauseMedia}
			controls={!stageVariant || blocked}
			onplay={() => (blocked = false)}
			loop={step.media.loop}
			playsinline
			src={step.media.src}
		>
			<track kind="captions" />
		</video>
	{/if}
{/if}
