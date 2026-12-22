<script lang="ts">
	import 'iconify-icon';

	let { media }: { media: StepMediaDefinition | null | undefined } = $props();

	const ICONS = {
		image: 'fluent:image-16-regular',
		audio: 'fluent:speaker-2-16-filled',
		video: 'fluent:video-16-filled'
	};
	let failedSource = $state('');
	const source = $derived(media?.src.trim() ?? '');
</script>

{#if media}
	<span class={['thumbnail', { missing: !source }]}>
		{#if media.type_ === 'image' && source && failedSource !== source}
			<img src={source} alt="" loading="lazy" onerror={() => (failedSource = source)} />
		{:else}
			<iconify-icon icon={ICONS[media.type_]}></iconify-icon>
		{/if}
	</span>
{/if}

<style>
	.thumbnail {
		display: grid;
		width: 48px;
		height: 27px;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 5px;
		background: var(--ed-control);
		place-items: center;
	}
	.missing {
		border: 1px dashed var(--party-danger);
		background: transparent;
		color: var(--party-danger);
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
