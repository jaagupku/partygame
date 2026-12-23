<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import {
		DEFAULT_BLUR_CIRCLE_START_SIZE,
		DEFAULT_IMAGE_BLUR_AMOUNT,
		DEFAULT_ZOOM_OUT_ORIGIN_X,
		DEFAULT_ZOOM_OUT_ORIGIN_Y,
		DEFAULT_ZOOM_OUT_START,
		getBlurCircleRadius,
		getRemainingBlurAmount,
		getScaledImageBlurAmount,
		mapRevealProgress
	} from '#lib/media/image-reveal.js';
	import { getYouTubeMedia } from '#lib/media/youtube.js';
	import { DEFAULT_COVER_COLOR } from '#lib/theme.js';
	import NumberField from './NumberField.svelte';
	import RevealCurveEditor from './RevealCurveEditor.svelte';
	import Segmented from './Segmented.svelte';
	import SliderField from './SliderField.svelte';
	import Switch from './Switch.svelte';
	import { IMAGE_REVEALS } from './helpers';
	import { addMedia, removeMedia, updateMediaType, type MediaType } from './step-edits';

	type Props = {
		step: StepDefinition;
		uploading: boolean;
		showAdvancedFields: boolean;
		onUploadMedia: (file: File, step: StepDefinition) => void;
	};

	let { step, uploading, showAdvancedFields, onUploadMedia }: Props = $props();

	const FILE_TYPES: Record<MediaType, string> = {
		image: 'image/*,.png,.jpg,.jpeg,.gif,.webp,.svg,.avif',
		audio: 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac',
		video: 'video/*,.mp4,.webm,.mov,.m4v,.ogv'
	};
	/** The slider moves in half doublings: 0 is no zoom, 9 is about 22×. */
	const zoomFromSlider = (value: number) => 2 ** (value / 2);
	const sliderFromZoom = (zoom: number) => Math.max(0, Math.min(9, Math.log2(zoom) * 2));

	let fileInput = $state<HTMLInputElement>();
	let previewWidth = $state(0);
	let previewHeight = $state(0);

	const media = $derived(step.media);
	const image = $derived(media?.type_ === 'image' ? media : null);
	const youTubeEmbed = $derived(
		media?.type_ === 'video'
			? (getYouTubeMedia(media.src, {
					controls: false,
					loop: media.loop,
					origin: typeof window === 'undefined' ? undefined : window.location.origin
				})?.embedUrl ?? null)
			: null
	);
	const mediaTypes = $derived([
		{
			value: 'image' as const,
			label: $messages.editor.picture,
			icon: 'fluent:image-16-regular'
		},
		{
			value: 'audio' as const,
			label: $messages.editor.audio,
			icon: 'fluent:speaker-2-16-regular'
		},
		{ value: 'video' as const, label: $messages.editor.video, icon: 'fluent:video-16-regular' }
	]);

	const blurAmount = $derived(image?.blur_amount ?? DEFAULT_IMAGE_BLUR_AMOUNT);
	const circleSize = $derived(image?.blur_circle_start_size ?? DEFAULT_BLUR_CIRCLE_START_SIZE);
	const zoom = $derived(image?.zoom_start ?? DEFAULT_ZOOM_OUT_START);
	const focusX = $derived((image?.zoom_origin_x ?? DEFAULT_ZOOM_OUT_ORIGIN_X) * 100);
	const focusY = $derived((image?.zoom_origin_y ?? DEFAULT_ZOOM_OUT_ORIGIN_Y) * 100);
	/** Around the circle there is either the blurred picture or one flat colour. */
	const covered = $derived(
		image?.reveal === 'blur_circle' && image.blur_circle_background === 'solid'
	);
	const curves = $derived({
		none: null,
		blur_to_clear: { key: 'blur_reveal_curve', label: $messages.editor.unblurSpeed },
		blur_circle: { key: 'blur_circle_reveal_curve', label: $messages.editor.circleSpeed },
		zoom_out: { key: 'zoom_reveal_curve', label: $messages.editor.zoomSpeed }
	} as const);
	const curve = $derived(image ? curves[image.reveal as keyof typeof curves] : null);

	/** The small picture plays the whole reveal in this time, whatever the timer says. */
	const PLAY_MS = 3000;
	const HOLD_MS = 800;
	let playFrame = 0;
	let playProgress = $state(0);
	/** 0 is how the picture starts, 1 is fully revealed. */
	const revealed = $derived(image && curve ? mapRevealProgress(playProgress, image[curve.key]) : 0);

	function stopReveal() {
		cancelAnimationFrame(playFrame);
		playProgress = 0;
	}

	function playReveal() {
		stopReveal();
		const startedAt = performance.now();
		const tick = (now: number) => {
			const elapsed = now - startedAt;
			if (elapsed >= PLAY_MS + HOLD_MS) {
				stopReveal();
				return;
			}
			playProgress = Math.min(1, Math.max(0, elapsed / PLAY_MS));
			playFrame = requestAnimationFrame(tick);
		};
		playFrame = requestAnimationFrame(tick);
	}

	$effect(() => {
		// Another picture or another kind of reveal starts from its own beginning.
		image?.src;
		image?.reveal;
		return stopReveal;
	});

	const pictureStyle = $derived.by(() => {
		if (covered) return 'visibility: hidden';
		if (image?.reveal === 'blur_to_clear' || image?.reveal === 'blur_circle') {
			const blur =
				image.reveal === 'blur_to_clear'
					? getRemainingBlurAmount(blurAmount, revealed)
					: blurAmount;
			return `filter: blur(${getScaledImageBlurAmount(blur, previewWidth, previewHeight)}px)`;
		}
		return '';
	});
	const circleRadius = $derived(
		getBlurCircleRadius(circleSize, revealed, previewWidth, previewHeight)
	);
	const shownZoom = $derived(1 + (zoom - 1) * (1 - revealed));

	function setFocus(event: MouseEvent & { currentTarget: HTMLElement }) {
		if (!image) return;
		const rect = event.currentTarget.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		image.zoom_origin_x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
		image.zoom_origin_y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
	}

	function resetZoom() {
		if (!image) return;
		image.zoom_start = image.zoom_origin_x = image.zoom_origin_y = undefined;
	}
</script>

{#if !media}
	<div class="ed-line">
		{#each mediaTypes as type (type.value)}
			<button class="ed-btn" type="button" onclick={() => addMedia(step, type.value)}>
				<iconify-icon icon={type.icon}></iconify-icon>{type.label}
			</button>
		{/each}
	</div>
{:else}
	<div class="ed-line between">
		<Segmented
			label={$messages.editor.media}
			value={media.type_}
			options={mediaTypes}
			onselect={(type) => updateMediaType(step, type)}
		/>
		<button class="ed-btn danger" type="button" onclick={() => removeMedia(step)}>
			<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>{$messages.common.remove}
		</button>
	</div>
	<div class="source">
		<input
			bind:value={media.src}
			class={['ed-input', { wrong: !media.src.trim() }]}
			aria-label={$messages.editor.sourceUrl}
			placeholder={media.type_ === 'video'
				? $messages.editor.videoSourcePlaceholder
				: $messages.editor.sourcePlaceholder}
		/>
		<button class="ed-btn" type="button" disabled={uploading} onclick={() => fileInput?.click()}>
			<iconify-icon icon="fluent:arrow-upload-16-filled"></iconify-icon>
			{uploading
				? $messages.editor.uploading
				: media.src.trim()
					? $messages.editor.replace
					: $messages.editor.upload}
		</button>
		<input
			bind:this={fileInput}
			class="hidden"
			type="file"
			aria-label={$messages.editor.upload}
			accept={FILE_TYPES[media.type_]}
			onchange={(event) => {
				const file = event.currentTarget.files?.[0];
				if (file) onUploadMedia(file, step);
				event.currentTarget.value = '';
			}}
		/>
	</div>

	{#if image}
		<div class="ed-field">
			<span class="ed-label">{$messages.editor.reveal}</span>
			<div class="fit">
				<Segmented
					label={$messages.editor.reveal}
					value={image.reveal}
					options={IMAGE_REVEALS.map((value) => ({
						value,
						label: $messages.editor.imageReveal[value]
					}))}
					onselect={(reveal) => (image.reveal = reveal)}
				/>
			</div>
		</div>
		{#if image.src.trim()}
			<div class={['settings', { plain: image.reveal === 'none' }]}>
				<!-- Shows how the picture starts, and plays the reveal when asked to. -->
				{#if image.reveal === 'zoom_out'}
					<button
						type="button"
						class="preview aim"
						aria-label={$messages.editor.setZoomFocus}
						title={$messages.editor.setZoomFocus}
						bind:clientWidth={previewWidth}
						bind:clientHeight={previewHeight}
						onclick={setFocus}
					>
						<img src={image.src} alt={step.title} />
						<!-- What the TV shows. -->
						<span
							class="window"
							style:width={`${100 / shownZoom}%`}
							style:height={`${100 / shownZoom}%`}
							style:left={`${focusX * (1 - 1 / shownZoom)}%`}
							style:top={`${focusY * (1 - 1 / shownZoom)}%`}
						></span>
					</button>
				{:else}
					<div
						class="preview"
						bind:clientWidth={previewWidth}
						bind:clientHeight={previewHeight}
						style:background={covered
							? (image.blur_circle_background_color ?? DEFAULT_COVER_COLOR)
							: undefined}
					>
						<img src={image?.src} alt={step.title} style={pictureStyle} />
						{#if image?.reveal === 'blur_circle'}
							<span
								class="circle"
								style:background-image={`url(${JSON.stringify(image.src)})`}
								style:clip-path={`circle(${circleRadius}px at 50% 50%)`}
							></span>
						{/if}
					</div>
				{/if}

				<div class="controls">
					{#if image.reveal === 'blur_circle'}
						<SliderField
							label={$messages.editor.circleAtStart}
							shown={`${Math.round(circleSize * 100)} %`}
							min={2}
							max={28}
							step={1}
							value={circleSize * 100}
							oninput={(value) => (image.blur_circle_start_size = value / 100)}
						/>
					{/if}
					{#if image.reveal === 'blur_to_clear' || (image.reveal === 'blur_circle' && !covered)}
						<SliderField
							label={$messages.editor.blurAtStart}
							shown={`${Math.round(blurAmount)} px`}
							min={0}
							max={96}
							step={1}
							value={blurAmount}
							oninput={(value) => (image.blur_amount = value)}
						/>
					{/if}
					{#if image.reveal === 'zoom_out'}
						<SliderField
							label={$messages.editor.zoomAtStart}
							shown={`${zoom.toFixed(1)}×`}
							min={0}
							max={9}
							step={0.1}
							value={sliderFromZoom(zoom)}
							oninput={(value) => (image.zoom_start = zoomFromSlider(value))}
						/>
						<div class="focus">
							<NumberField
								label={$messages.editor.focusX}
								min={0}
								max={100}
								suffix="%"
								value={Math.round(focusX)}
								oninput={(value) =>
									(image.zoom_origin_x = value === undefined ? undefined : value / 100)}
							/>
							<NumberField
								label={$messages.editor.focusY}
								min={0}
								max={100}
								suffix="%"
								value={Math.round(focusY)}
								oninput={(value) =>
									(image.zoom_origin_y = value === undefined ? undefined : value / 100)}
							/>
							<button class="ed-btn ghost" type="button" onclick={resetZoom}>
								<iconify-icon icon="fluent:arrow-counterclockwise-16-filled"></iconify-icon>
								{$messages.editor.reset}
							</button>
						</div>
					{/if}
				</div>
			</div>
		{/if}
		{#if image.reveal === 'blur_circle'}
			<div class="ed-field">
				<span class="ed-label">{$messages.editor.aroundCircle}</span>
				<div class="ed-line">
					<Segmented
						label={$messages.editor.aroundCircle}
						value={image.blur_circle_background ?? 'blur'}
						options={[
							{ value: 'blur', label: $messages.editor.blurredPicture },
							{ value: 'solid', label: $messages.editor.solidColour }
						]}
						onselect={(value) => {
							image.blur_circle_background = value;
							if (value === 'solid') image.blur_circle_background_color ??= DEFAULT_COVER_COLOR;
						}}
					/>
					{#if covered}
						<input
							type="color"
							class="colour"
							aria-label={$messages.editor.solidColour}
							value={image.blur_circle_background_color ?? DEFAULT_COVER_COLOR}
							oninput={(event) => (image.blur_circle_background_color = event.currentTarget.value)}
						/>
					{/if}
				</div>
			</div>
		{/if}
		{#if showAdvancedFields && curve}
			<RevealCurveEditor
				media={image}
				curveKey={curve.key}
				label={curve.label}
				onplay={playReveal}
			/>
		{/if}
	{:else if media.src.trim()}
		{#if media.type_ === 'audio'}
			<audio controls src={media.src}></audio>
		{:else if youTubeEmbed}
			<div class="preview video">
				<iframe
					src={youTubeEmbed}
					title={$messages.common.preview}
					allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
					referrerpolicy="strict-origin-when-cross-origin"
					allowfullscreen
				></iframe>
				{#if media.type_ === 'video' && media.hide_youtube_title}
					<span class="title-cover"></span>
				{/if}
			</div>
		{:else}
			<video class="preview video" controls loop={media.loop} src={media.src}>
				<track kind="captions" />
			</video>
		{/if}
	{/if}

	<div class="ed-line switches">
		{#if media.type_ === 'video'}
			<Switch
				label={$messages.editor.autoplay}
				checked={media.autoplay ?? true}
				onchange={(on) => {
					if (step.media?.type_ === 'video') step.media.autoplay = on;
				}}
			/>
		{/if}
		{#if media.type_ !== 'image'}
			<Switch label={$messages.editor.loop} bind:checked={media.loop} />
		{/if}
		{#if media.type_ === 'video' && youTubeEmbed}
			<Switch
				label={$messages.editor.hideYouTubeTitle}
				checked={media.hide_youtube_title ?? false}
				onchange={(on) => {
					if (step.media?.type_ === 'video') step.media.hide_youtube_title = on;
				}}
			/>
		{/if}
	</div>
{/if}

<style>
	.between {
		justify-content: space-between;
	}
	.source {
		display: flex;
		gap: 8px;
	}
	.fit {
		display: flex;
	}
	.settings {
		display: grid;
		align-items: start;
		gap: 14px;
		grid-template-columns: 196px minmax(0, 1fr);
	}
	.controls {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.focus {
		display: grid;
		align-items: end;
		gap: 8px;
		grid-template-columns: 1fr 1fr auto;
	}
	.preview {
		position: relative;
		display: block;
		overflow: hidden;
		border-radius: 8px;
		background: var(--ed-control);
	}
	.preview img {
		display: block;
		width: 100%;
		max-height: 220px;
		object-fit: cover;
	}
	.plain .preview {
		width: 196px;
	}
	.aim {
		cursor: crosshair;
	}
	.window {
		position: absolute;
		border: 2px solid var(--party-paper);
		border-radius: 3px;
		box-shadow: 0 0 0 999px color-mix(in srgb, var(--party-media-bg) 55%, transparent);
		pointer-events: none;
	}
	.circle {
		position: absolute;
		inset: 0;
		background-position: center;
		background-size: cover;
	}
	.video {
		width: min(100%, 320px);
		aspect-ratio: 16 / 9;
		background: var(--party-media-bg);
	}
	iframe {
		width: 100%;
		height: 100%;
		border: 0;
	}
	.title-cover {
		position: absolute;
		inset: 0 0 auto;
		height: 13%;
		min-height: 28px;
		background: var(--party-media-bg);
		pointer-events: none;
	}
	audio {
		width: min(100%, 420px);
		height: 40px;
	}
	.colour {
		width: 44px;
		height: var(--ed-height);
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
		cursor: pointer;
		padding: 4px;
	}
	.switches {
		gap: 6px 18px;
	}
	.switches:empty {
		display: none;
	}
	@media (max-width: 767px) {
		.settings {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
