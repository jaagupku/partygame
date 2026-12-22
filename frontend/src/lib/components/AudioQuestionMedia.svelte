<script lang="ts">
	import { normalizedVolume } from '#lib/media/playback.js';

	interface AudioQuestionMediaProps {
		src: string;
		loop?: boolean;
		volume?: number;
		shouldPauseMedia?: boolean;
		shouldResumePausedMedia?: boolean;
		playbackRevision?: number;
		/** Off when a parent draws its own player. */
		controls?: boolean;
		currentTime?: number;
		duration?: number;
		paused?: boolean;
	}

	let {
		src,
		loop = false,
		volume = 1,
		shouldPauseMedia = false,
		shouldResumePausedMedia = false,
		playbackRevision = 0,
		controls = true,
		currentTime = $bindable(0),
		duration = $bindable(0),
		paused = $bindable(true)
	}: AudioQuestionMediaProps = $props();

	let audioElement = $state<HTMLAudioElement | null>(null);
	let shouldResumeMedia = $state(false);
	let lastPlaybackRevision = $state(0);

	$effect(() => {
		if (!audioElement) {
			return;
		}

		audioElement.volume = normalizedVolume(volume);

		if (playbackRevision > lastPlaybackRevision) {
			lastPlaybackRevision = playbackRevision;
			audioElement.currentTime = 0;
			shouldResumeMedia = false;
			audioElement.play().catch(() => {
				// Ignore autoplay restrictions; the host can press play again if needed.
			});
			return;
		}

		if (shouldPauseMedia) {
			if (!audioElement.paused) {
				shouldResumeMedia = true;
				audioElement.pause();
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

		audioElement
			.play()
			.then(() => {
				shouldResumeMedia = false;
			})
			.catch(() => {
				shouldResumeMedia = false;
			});
	});
</script>

<audio
	bind:this={audioElement}
	bind:currentTime
	bind:duration
	bind:paused
	class="w-full"
	{controls}
	{loop}
	{src}
></audio>
