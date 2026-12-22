<script lang="ts">
	import { beginDisplayFullscreen } from '#lib/display-fullscreen.js';
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { encodeDefinitionIdForPath } from '#lib/definition-paths.js';
	import { loadGameCatalog, type GameType } from '#lib/game-catalog.js';
	import { messages } from '#lib/i18n.js';
	const {
		startWith,
		initialSettings,
		frozenTitle,
		onsubmit,
		oncancel,
		submitLabel
	}: {
		/** The game chosen in the library. */
		startWith?: string;
		initialSettings?: GameSetupSettings;
		frozenTitle?: string;
		onsubmit?: (settings: GameSetupSettings) => Promise<void>;
		oncancel?: () => void;
		submitLabel?: string;
	} = $props();

	let definitions = $state<DefinitionSummary[]>([]);
	let definitionId = $state(untrack(() => initialSettings?.definition_id ?? ''));
	let hostEnabled = $state(untrack(() => initialSettings?.host_enabled ?? true));
	let selectedDefinition = $state<GameDefinition | null>(null);
	let loadingDefinition = $state(false);
	let catalog = $state<GameType[]>([]);
	let loading = $state(true);
	let setupFailed = $state(false);
	let previewFailed = $state(false);
	let createFailed = $state(false);
	let creating = $state(false);
	let previewRequest = 0;
	const gameType = 'trivia';
	const frozenSelected = $derived(
		Boolean(frozenTitle && definitionId === initialSettings?.definition_id)
	);
	const selectedGame = $derived(catalog.find((game) => game.id === gameType));
	const available = $derived(selectedGame?.availability === 'available');
	const selectedDefinitionSummary = $derived(
		definitions.find((definition) => definition.id === definitionId) ?? null
	);

	async function loadSetup() {
		loading = true;
		setupFailed = false;
		try {
			const [games, response] = await Promise.all([
				loadGameCatalog(),
				fetch('/api/v1/definitions')
			]);
			if (!response.ok) throw new Error('Setup failed');
			catalog = games;
			definitions = await response.json();
			if (
				frozenTitle &&
				initialSettings?.definition_id &&
				!definitions.some((d) => d.id === initialSettings.definition_id)
			) {
				definitions = [
					{ id: initialSettings.definition_id, title: frozenTitle } as DefinitionSummary,
					...definitions
				];
			}
			definitionId =
				initialSettings?.definition_id ??
				definitions.find((definition) => definition.id === startWith)?.id ??
				definitions.find((definition) => definition.id === 'quiz_demo')?.id ??
				definitions[0]?.id ??
				'';
		} catch {
			setupFailed = true;
		} finally {
			loading = false;
		}
	}

	/** Brings the chosen game into view in a long list. */
	function reveal(node: HTMLElement, chosen: boolean) {
		if (chosen) node.scrollIntoView?.({ block: 'nearest' });
	}

	onMount(() => {
		void loadSetup();
	});

	$effect(() => {
		if (definitionId) void loadDefinition(definitionId);
	});

	async function loadDefinition(id: string) {
		const request = ++previewRequest;
		if (frozenTitle && id === initialSettings?.definition_id) {
			loadingDefinition = false;
			previewFailed = false;
			selectedDefinition = null;
			return;
		}
		loadingDefinition = true;
		previewFailed = false;
		selectedDefinition = null;
		createFailed = false;
		try {
			const response = await fetch(`/api/v1/definitions/${encodeDefinitionIdForPath(id)}`);
			if (!response.ok) throw new Error('Preview failed');
			const definition: GameDefinition = await response.json();
			if (request === previewRequest) selectedDefinition = definition;
		} catch {
			if (request === previewRequest) previewFailed = true;
		} finally {
			if (request === previewRequest) loadingDefinition = false;
		}
	}

	async function createGame() {
		if (creating || !available || (!selectedDefinition && !frozenSelected) || loadingDefinition)
			return;
		creating = true;
		createFailed = false;
		let cancelFullscreen: (() => void) | undefined;
		let openedDisplay = false;
		try {
			if (onsubmit) {
				await onsubmit({
					game_type: gameType,
					definition_id: definitionId,
					host_enabled: hostEnabled
				});
				return;
			}
			cancelFullscreen = beginDisplayFullscreen();
			const response = await fetch('/api/v1/lobby/create', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					game_type: gameType,
					definition_id: definitionId,
					host_enabled: hostEnabled
				})
			});
			if (!response.ok) throw new Error('Creation failed');
			const lobby: Lobby = await response.json();
			await goto(`/host/${lobby.join_code}`);
			openedDisplay = true;
		} catch {
			createFailed = true;
		} finally {
			if (!openedDisplay) cancelFullscreen?.();
			creating = false;
		}
	}
</script>

<svelte:head>
	{#if !onsubmit}<title>{$messages.create.title} | {$messages.common.appName}</title>{/if}
</svelte:head>

{#if loading}
	<p role="status">{$messages.gameCatalog.loading}</p>
{:else if setupFailed}
	<div class="problem" role="alert">
		<p>{$messages.gameCatalog.setupFailed}</p>
		<button class="btn btn-ghost" onclick={loadSetup}>{$messages.gameCatalog.retry}</button>
	</div>
{:else if !available}
	<p role="status">{$messages.gameCatalog.unavailable}</p>
{:else}
	<div class="layout">
		<fieldset class="games" disabled={creating}>
			<legend class="sr-only">{$messages.create.games}</legend>
			{#each definitions as definition (definition.id)}
				<label use:reveal={definition.id === definitionId}>
					<input
						class="sr-only"
						type="radio"
						name="definition"
						value={definition.id}
						bind:group={definitionId}
					/>
					{definition.title}
				</label>
			{/each}
		</fieldset>
		<section>
			<h1 class="page-heading">
				{selectedDefinition?.title ?? selectedDefinitionSummary?.title ?? $messages.create.title}
			</h1>
			{#if previewFailed && !frozenSelected}
				<div class="problem" role="alert">
					<p>{$messages.gameCatalog.previewFailed}</p>
					<button class="btn btn-ghost" onclick={() => loadDefinition(definitionId)}>
						{$messages.gameCatalog.retry}
					</button>
				</div>
			{:else if selectedDefinition}
				<ol>
					{#each selectedDefinition.rounds as round, index (round.id)}
						<li>
							<b>{index + 1}</b>
							<span>{round.title ?? $messages.hostPhone.round(index + 1)}</span>
							<small>{$messages.create.questions(round.steps.length)}</small>
						</li>
					{/each}
				</ol>
			{/if}
			{#if definitions.length === 0}<p role="status">{$messages.gameCatalog.empty}</p>{/if}
			<fieldset class="runs" disabled={creating}>
				<legend class="sr-only">{$messages.create.whoRuns}</legend>
				<label>
					<input class="sr-only" type="radio" value={false} bind:group={hostEnabled} />
					{$messages.create.runsItself}
				</label>
				<label>
					<input class="sr-only" type="radio" value={true} bind:group={hostEnabled} />
					{$messages.create.hostOnPhone}
				</label>
			</fieldset>
			{#if createFailed}<p role="alert">{$messages.gameCatalog.createFailed}</p>{/if}
			<div class="buttons">
				<button
					type="button"
					class="phone-action"
					onclick={createGame}
					disabled={creating || loadingDefinition || (!selectedDefinition && !frozenSelected)}
				>
					{creating
						? onsubmit
							? $messages.continueGame.preparing
							: $messages.gameCatalog.creating
						: (submitLabel ?? $messages.create.createLobby)}
				</button>
				{#if oncancel}
					<button type="button" class="phone-action quiet" disabled={creating} onclick={oncancel}>
						{$messages.common.back}
					</button>
				{/if}
			</div>
		</section>
	</div>
{/if}

<style>
	.layout {
		display: grid;
		width: 100%;
		max-width: 70rem;
		gap: 28px;
		margin-inline: auto;
	}
	.problem {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 16px;
	}
	.games {
		display: flex;
		max-height: 240px;
		flex-direction: column;
		gap: 4px;
		overflow-y: auto;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 12px;
	}
	.games label {
		flex-shrink: 0;
		border-radius: 14px;
		cursor: pointer;
		font-size: 16px;
		font-weight: 600;
		overflow-wrap: anywhere;
		padding: 14px 16px;
	}
	.games label:hover {
		background: color-mix(in srgb, var(--party-ink) 5%, transparent);
	}
	.games label:has(:checked) {
		background: color-mix(in srgb, var(--party-ink) 6%, transparent);
		box-shadow: inset 0 0 0 2px var(--party-primary-ink);
		font-weight: 700;
	}
	section {
		display: flex;
		min-width: 0;
		max-width: 760px;
		flex-direction: column;
		gap: 28px;
	}
	ol {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	li {
		display: flex;
		min-height: 56px;
		align-items: center;
		gap: 16px;
		border-radius: 14px;
		background: var(--party-surface);
		padding: 8px 20px;
	}
	li b {
		width: 24px;
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 20px;
	}
	li span {
		min-width: 0;
		flex: 1;
		font-size: 17px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	li small {
		color: var(--party-subtle);
		font-size: 15px;
		white-space: nowrap;
	}
	.runs {
		display: flex;
		align-self: flex-start;
		gap: 4px;
		border-radius: 16px;
		background: var(--party-surface);
		padding: 6px;
	}
	.runs label {
		display: flex;
		min-height: 48px;
		align-items: center;
		border-radius: 12px;
		color: var(--party-subtle);
		cursor: pointer;
		font-size: 16px;
		font-weight: 600;
		line-height: 1.15;
		padding: 0 22px;
		text-align: center;
	}
	.runs label:has(:checked) {
		background: var(--party-muted-control);
		color: var(--party-ink);
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--party-primary-ink);
		outline-offset: 2px;
	}
	.buttons {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	@media (min-width: 860px) {
		.layout {
			align-items: start;
			grid-template-columns: 300px minmax(0, 1fr);
			gap: 48px;
		}
		.games {
			max-height: calc(100dvh - 10rem);
		}
		.buttons {
			flex-direction: row;
		}
		.buttons .phone-action {
			width: auto;
			height: 64px;
			padding: 0 44px;
		}
	}
</style>
