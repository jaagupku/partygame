<script lang="ts">
	import { resolvePresentation } from '#lib/presentation/registry.js';
	import { primePresentationAudio } from '#lib/presentation/audio-driver.js';
	import { beginDisplayFullscreen } from '#lib/display-fullscreen.js';
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { messages, locale } from '#lib/i18n.js';
	const {
		initialSettings,
		onsubmit,
		oncancel,
		submitLabel
	}: {
		initialSettings?: GameSetupSettings;
		onsubmit?: (settings: GameSetupSettings) => Promise<void>;
		oncancel?: () => void;
		submitLabel?: string;
	} = $props();
	type Mode = 'guess' | 'compare' | 'mixed';
	type ProductRange = 'groceries' | 'electronics' | 'furniture' | 'antiques' | 'clothing';
	type Availability = {
		ranges: { product_range: ProductRange; available: boolean; captured_at: string | null }[];
		combinations: { mode: Mode; product_ranges: ProductRange[]; questions: number }[];
	};
	let mode = $state<Mode>(untrack(() => initialSettings?.price_settings?.mode ?? 'mixed'));
	let productRanges = $state<ProductRange[]>(
		untrack(() => initialSettings?.price_settings?.product_ranges ?? [])
	);
	let selectionInitialized = untrack(() => Boolean(initialSettings?.price_settings));
	let questions = $state(untrack(() => initialSettings?.price_settings?.questions ?? 10));
	let seconds = $state(untrack(() => initialSettings?.price_settings?.answer_seconds ?? 30));
	let revealSeconds = $state(untrack(() => initialSettings?.price_settings?.reveal_seconds ?? 4));
	let hostEnabled = $state(untrack(() => initialSettings?.host_enabled ?? false));
	let availability = $state<Availability | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let creating = $state(false);
	let createError = $state<'unavailable' | 'createFailed' | null>(null);
	const playable = $derived(
		availability?.combinations.some(
			(c) =>
				c.mode === mode &&
				c.questions === questions &&
				c.product_ranges.length === productRanges.length &&
				c.product_ranges.every((range) => productRanges.includes(range))
		) ?? false
	);
	async function load() {
		loading = true;
		failed = false;
		try {
			const response = await fetch('/api/v1/game-types/price_guessing/availability');
			if (!response.ok) throw new Error('Availability failed');
			const loaded: Availability = await response.json();
			availability = loaded;
			const available = loaded.ranges
				.filter((range) => range.available)
				.map((range) => range.product_range);
			productRanges = selectionInitialized ? productRanges : available;
			if (available.length) selectionInitialized = true;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}
	onMount(() => {
		void load();
	});
	async function create() {
		if (!playable || creating) return;
		creating = true;
		createError = null;
		let cancelAudio: (() => void) | undefined;
		let cancelFullscreen: (() => void) | undefined;
		let openedDisplay = false;
		try {
			if (onsubmit) {
				await onsubmit({
					game_type: 'price_guessing',
					host_enabled: hostEnabled,
					price_settings: {
						mode,
						product_ranges: productRanges,
						questions,
						answer_seconds: seconds,
						reveal_seconds: revealSeconds
					}
				});
				return;
			}
			if (resolvePresentation('price_guessing')?.audio) cancelAudio = primePresentationAudio();
			cancelFullscreen = beginDisplayFullscreen();
			const response = await fetch('/api/v1/lobby/create', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					game_type: 'price_guessing',
					host_enabled: hostEnabled,
					price_settings: {
						mode,
						product_ranges: productRanges,
						questions,
						answer_seconds: seconds,
						reveal_seconds: revealSeconds
					}
				})
			});
			if (!response.ok) {
				createError = response.status === 409 ? 'unavailable' : 'createFailed';
				return;
			}
			const lobby: Lobby = await response.json();
			await goto(`/host/${lobby.join_code}`);
			openedDisplay = true;
		} catch {
			createError = 'createFailed';
		} finally {
			if (!openedDisplay) {
				cancelFullscreen?.();
				cancelAudio?.();
			}
			creating = false;
		}
	}
</script>

<div class="setup-page">
	<h1 class="page-heading">{$messages.priceGame.title}</h1>
	<div class="flex flex-col gap-6">
		{#if loading}<p role="status">{$messages.priceGame.loading}</p>
		{:else if failed}<div role="alert">
				<p>{$messages.priceGame.loadFailed}</p>
				<button class="btn btn-primary" onclick={load}>{$messages.priceGame.retry}</button>
			</div>
		{:else}
			<fieldset disabled={creating} class="grid min-w-0 gap-5 sm:grid-cols-2">
				<label class="input-wrap">
					<span class="field-label">{$messages.priceGame.mode}</span><select
						class="input"
						bind:value={mode}
					>
						{#each ['guess', 'compare', 'mixed'] as option}<option value={option}>
								{$messages.priceGame[option as Mode]}
							</option>{/each}
					</select>
				</label>
				<fieldset class="min-w-0 sm:col-span-2">
					<legend class="field-label">{$messages.priceGame.productRange}</legend>
					<div class="grid gap-2 sm:grid-cols-2">
						{#each availability?.ranges ?? [] as range}
							<label class="setup-option flex min-h-12 items-center gap-3 rounded-lg border p-3">
								<input
									type="checkbox"
									value={range.product_range}
									bind:group={productRanges}
									disabled={!range.available}
									aria-label={$messages.priceGame[range.product_range]}
									aria-describedby={`dataset-${range.product_range}`}
								/>
								<span>
									{$messages.priceGame[range.product_range]}
									<span
										id={`dataset-${range.product_range}`}
										class="theme-text-muted block text-sm font-medium"
									>
										{range.available && range.captured_at
											? new Date(range.captured_at).toLocaleDateString($locale)
											: $messages.priceGame.noDataset}
									</span>
								</span>
							</label>
						{/each}
					</div>
				</fieldset>
				<label class="input-wrap">
					<span class="field-label">{$messages.priceGame.questions}</span><select
						class="input"
						bind:value={questions}
					>
						{#each [5, 10, 15, 20] as value}<option {value}>{value}</option>{/each}
					</select>
				</label>
				<label class="input-wrap">
					<span class="field-label">{$messages.priceGame.answerTime}</span><select
						class="input"
						bind:value={seconds}
					>
						{#each [15, 30, 45, 60] as value}<option {value}>
								{value}
								{$messages.priceGame.seconds}
							</option>{/each}
					</select>
				</label>
				{#if !hostEnabled}
					<label class="input-wrap">
						<span class="field-label">{$messages.priceGame.revealTime}</span><select
							class="input"
							bind:value={revealSeconds}
						>
							{#each [4, 6, 8, 10, 15] as value}<option {value}>
									{value}
									{$messages.priceGame.seconds}
								</option>{/each}
						</select>
					</label>
				{/if}
				<label class="input-wrap">
					<span class="field-label">{$messages.priceGame.progression}</span><select
						class="input"
						bind:value={hostEnabled}
					>
						<option value={false}>{$messages.priceGame.automatic}</option><option value={true}>
							{$messages.priceGame.hostPaced}
						</option>
					</select>
				</label>
			</fieldset>
			{#if !playable}<p role="status">{$messages.priceGame.unavailable}</p>
				<button class="btn btn-ghost" onclick={load}>{$messages.priceGame.retry}</button>{/if}
			{#if createError}<p role="alert">{$messages.priceGame[createError]}</p>{/if}
			<button class="phone-action" disabled={!playable || creating} onclick={create}>
				{creating
					? onsubmit
						? $messages.continueGame.preparing
						: $messages.gameCatalog.creating
					: (submitLabel ?? $messages.create.createLobby)}
			</button>
		{/if}
		{#if oncancel}
			<button type="button" class="phone-action quiet" disabled={creating} onclick={oncancel}>
				{$messages.common.back}
			</button>
		{/if}
	</div>
</div>
