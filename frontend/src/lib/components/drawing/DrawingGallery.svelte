<script lang="ts">
	import { onMount } from 'svelte';
	import ArtGrid from '#lib/components/tv/ArtGrid.svelte';
	import ArtTile from '#lib/components/tv/ArtTile.svelte';
	import { messages } from '#lib/i18n.js';
	import { drawingText } from './helpers';
	let {
		items,
		lobbyId,
		runId,
		language
	}: { items: MashupArtwork[]; lobbyId: string; runId: string; language: 'en' | 'et' } = $props();
	let index = $state(0);
	let paused = $state(false);
	let value = $state<DrawingSubmission | null>(null);
	let failed = $state(false);
	let retry = $state(0);
	let nextAt = Date.now() + 7000;
	const cache = new Map<string, DrawingSubmission>();
	const item = $derived(items[index % items.length]);
	async function load(id: string, signal: AbortSignal) {
		if (cache.has(id)) return cache.get(id)!;
		const response = await fetch(`/api/v1/lobby/${lobbyId}/drawing/${runId}/${id}`, { signal });
		if (!response.ok) throw new Error('Gallery unavailable');
		const drawing: DrawingSubmission = await response.json();
		if (signal.aborted) return null;
		cache.set(id, drawing);
		return drawing;
	}
	$effect(() => {
		const current = item;
		const following = items[(index + 1) % items.length];
		void retry;
		const controller = new AbortController();
		value = current ? (cache.get(current.id) ?? null) : null;
		failed = false;
		if (current) {
			void load(current.id, controller.signal)
				.then((drawing) => {
					if (!controller.signal.aborted) value = drawing;
					if (following) return load(following.id, controller.signal);
				})
				.catch(() => {
					if (!controller.signal.aborted && !value) failed = true;
				});
			for (const key of cache.keys())
				if (key !== current.id && key !== following?.id) cache.delete(key);
		}
		return () => controller.abort();
	});
	function move(amount: number) {
		index = (index + amount + items.length) % items.length;
		nextAt = Date.now() + 7000;
	}
	onMount(() => {
		paused = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		const timer = setInterval(() => {
			if (failed) retry += 1;
			if (!paused && Date.now() >= nextAt) move(1);
		}, 1000);
		return () => clearInterval(timer);
	});
</script>

<aside class="gallery" aria-label={$messages.drawingMashup.gallery}>
	{#if item}
		<h2>{drawingText(item.topic, 'topic', language)}</h2>
		<p class="criterion">{drawingText(item.criterion, 'criterion', language)}</p>
		<div class="art">
			{#if value}
				<ArtGrid items={[{ id: item.id, value }]}>
					{#snippet children(shown)}
						<ArtTile
							drawing={shown.value}
							letter={String(index + 1)}
							artistName={item.player_name ?? ''}
							points={item.points ? `+${item.points}` : '0'}
							animate
						/>
					{/snippet}
				</ArtGrid>
			{:else}
				<p role="status">
					{failed ? $messages.drawingMashup.galleryError : $messages.common.loading}
				</p>
			{/if}
		</div>
	{/if}
	<!-- For a host with a mouse; hidden while the cursor is idle. -->
	<div class="controls">
		<button onclick={() => move(-1)} aria-label={$messages.drawingMashup.previous}>‹</button>
		<button
			onclick={() => {
				paused = !paused;
				nextAt = Date.now() + 7000;
			}}
		>
			{paused ? $messages.drawingMashup.resume : $messages.drawingMashup.pause}
		</button>
		<button onclick={() => move(1)} aria-label={$messages.drawingMashup.next}>›</button>
	</div>
</aside>

<style>
	.gallery {
		position: relative;
		display: flex;
		width: 980px;
		min-height: 0;
		flex-shrink: 0;
		flex-direction: column;
	}
	h2 {
		overflow: hidden;
		font-size: 48px;
		font-weight: 700;
		line-height: 1.15;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.criterion {
		overflow: hidden;
		color: var(--party-primary-ink);
		font-size: 34px;
		font-weight: 600;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.art {
		display: flex;
		min-height: 0;
		margin-top: 20px;
		flex: 1;
		font-size: 32px;
	}
	.controls {
		position: absolute;
		top: 170px;
		right: 14px;
		display: flex;
		gap: 8px;
	}
	button {
		min-width: 56px;
		height: 56px;
		border-radius: 18px;
		background: color-mix(in srgb, var(--party-media-bg) 90%, transparent);
		color: var(--party-media-ink);
		padding: 0 18px;
		font-size: 26px;
		font-weight: 700;
	}
	:global([data-cursor-idle]) .controls {
		display: none;
	}
</style>
