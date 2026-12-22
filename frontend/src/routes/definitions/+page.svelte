<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { currentUser } from '#lib/auth-store.js';
	import { downloadBlob } from '#lib/browser-download.js';
	import { encodeDefinitionIdForPath } from '#lib/definition-paths.js';
	import { canEditDefinitionForUser } from '#lib/definition-permissions.js';
	import { readErrorDetail } from '#lib/http-errors.js';
	import { messages } from '#lib/i18n.js';
	import { showErrorToast, showSuccessToast } from '#lib/toast-store.js';

	let definitions = $state<DefinitionSummary[]>([]);
	let loading = $state(false);
	let exportingDefinitionId = $state<string | null>(null);
	let importing = $state(false);
	let loadFailed = $state(false);
	let importInput = $state<HTMLInputElement | null>(null);
	let search = $state('');
	const shown = $derived(
		definitions.filter((definition) =>
			definition.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
		)
	);

	function ownerLabel(definition: DefinitionSummary) {
		if ($currentUser && definition.owner_user_id === $currentUser.id)
			return $messages.definitions.you;
		return definition.owner_display_name ?? $messages.definitions.builtIn;
	}

	function visibilityLabel(visibility: DefinitionVisibility) {
		if (visibility === 'private') {
			return $messages.definitions.visibilityPrivate;
		}
		if (visibility === 'login_required') {
			return $messages.definitions.visibilityLoginRequired;
		}
		return $messages.definitions.visibilityPublic;
	}

	onMount(loadDefinitions);

	async function loadDefinitions() {
		loading = true;
		loadFailed = false;
		const response = await fetch('/api/v1/definitions');
		loading = false;
		if (!response.ok) {
			loadFailed = true;
			showErrorToast($messages.definitions.couldNotLoadDefinitions);
			return;
		}
		definitions = await response.json();
	}

	async function exportDefinition(definitionId: string) {
		exportingDefinitionId = definitionId;
		const response = await fetch(
			`/api/v1/definitions/${encodeDefinitionIdForPath(definitionId)}/export`
		);
		exportingDefinitionId = null;
		if (!response.ok) {
			showErrorToast(
				(await readErrorDetail(response)) || $messages.definitions.couldNotExportDefinition
			);
			return;
		}
		downloadBlob(await response.blob(), `${definitionId}.zip`);
		showSuccessToast($messages.definitions.definitionExported);
	}

	async function importDefinition(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) {
			return;
		}
		importing = true;
		const response = await fetch('/api/v1/definitions/import', {
			method: 'POST',
			headers: {
				'Content-Type': file.type || 'application/zip'
			},
			body: file
		});
		importing = false;
		input.value = '';
		if (!response.ok) {
			showErrorToast(
				(await readErrorDetail(response)) || $messages.definitions.couldNotImportDefinition
			);
			return;
		}
		const importedDefinition = (await response.json()) as GameDefinition;
		showSuccessToast($messages.definitions.definitionImported);
		goto(`/definitions/${encodeDefinitionIdForPath(importedDefinition.id)}`);
	}
</script>

<svelte:head>
	<title>{$messages.definitions.title} | {$messages.common.appName}</title>
</svelte:head>

<div class="library">
	<div class="bar">
		<h1 class="page-heading">{$messages.definitions.title}</h1>
		<label class="search">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
			</svg>
			<input
				type="search"
				bind:value={search}
				placeholder={$messages.definitions.search}
				aria-label={$messages.definitions.search}
			/>
		</label>
		{#if $currentUser}
			<button
				class="square"
				type="button"
				aria-label={$messages.definitions.importGame}
				title={$messages.definitions.importGame}
				onclick={() => importInput?.click()}
				disabled={importing}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M12 3v12M7 10l5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
				</svg>
			</button>
			<input
				bind:this={importInput}
				class="hidden"
				type="file"
				accept=".zip,application/zip"
				onchange={importDefinition}
			/>
			<a class="new" href="/definitions/new">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
				{$messages.definitions.newGame}
			</a>
		{/if}
	</div>

	{#if loading}
		<p class="note" role="status">{$messages.common.loading}</p>
	{:else if !loadFailed && shown.length === 0}
		<p class="note">
			{definitions.length === 0
				? $currentUser
					? $messages.definitions.noDefinitionsYet
					: $messages.definitions.signInToCreate
				: $messages.definitions.nothingFound}
		</p>
	{:else}
		<div class="games">
			{#each shown as definition (definition.id)}
				<article class="definition-library-card">
					<div class="top">
						<div>
							<h2>{definition.title}</h2>
							<p>
								{ownerLabel(definition)} · {$messages.create.questions(definition.question_count)}
							</p>
						</div>
						<svg viewBox="0 0 24 24" role="img" aria-label={visibilityLabel(definition.visibility)}>
							{#if definition.visibility === 'public'}
								<circle cx="12" cy="12" r="9" />
								<path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
							{:else}
								<rect x="5" y="11" width="14" height="10" rx="2" />
								<path d="M8 11V8a4 4 0 0 1 8 0v3" />
							{/if}
						</svg>
					</div>
					<div class="actions">
						<a
							class="host"
							href={`/create?game=trivia&definition=${encodeURIComponent(definition.id)}`}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
							{$messages.definitions.host}
						</a>
						{#if canEditDefinitionForUser(definition, $currentUser)}
							<a class="edit" href={`/definitions/${encodeDefinitionIdForPath(definition.id)}`}>
								{$messages.common.edit}
							</a>
						{/if}
						<button
							type="button"
							class="export"
							aria-label={$messages.definitions.exportGame(definition.title)}
							title={$messages.editor.exportDefinition}
							onclick={() => exportDefinition(definition.id)}
							disabled={exportingDefinitionId === definition.id}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 15V3M7 8l5-5 5 5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
							</svg>
						</button>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</div>

<style>
	.library {
		display: flex;
		max-width: 80rem;
		flex-direction: column;
		gap: 28px;
		margin-inline: auto;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	h1 {
		flex: 1 1 14rem;
	}
	svg {
		width: 20px;
		height: 20px;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.search {
		display: flex;
		height: 48px;
		flex: 0 1 280px;
		align-items: center;
		gap: 10px;
		border: 1px solid var(--party-border);
		border-radius: 14px;
		background: var(--party-surface);
		color: var(--party-subtle);
		padding: 0 14px;
	}
	.search:focus-within {
		border-color: var(--party-primary-ink);
	}
	.search input {
		min-width: 0;
		flex: 1;
		background: transparent;
		color: var(--party-ink);
		font-size: 16px;
		outline: none;
	}
	.square,
	.export {
		display: grid;
		width: 48px;
		height: 48px;
		border: 1px solid var(--party-border);
		border-radius: 14px;
		place-items: center;
	}
	.new,
	.host,
	.edit {
		display: flex;
		height: 48px;
		align-items: center;
		gap: 8px;
		border-radius: 14px;
		font-size: 16px;
		font-weight: 700;
		padding: 0 20px;
	}
	.new,
	.host {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.host svg {
		width: 14px;
		fill: currentColor;
		stroke: none;
	}
	.edit {
		border: 1px solid var(--party-border);
		font-weight: 600;
	}
	.host,
	.edit,
	.export {
		height: 44px;
		border-radius: 12px;
		font-size: 15px;
	}
	.export {
		width: 44px;
		border: 0;
		margin-left: auto;
		color: var(--party-subtle);
	}
	button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	.note {
		color: var(--party-subtle);
		font-size: 18px;
		padding: 48px 0;
		text-align: center;
	}
	.games {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
		gap: 20px;
	}
	article {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 24px;
		border-radius: 24px;
		background: var(--party-surface);
		padding: 22px;
	}
	.top {
		display: flex;
		align-items: flex-start;
		gap: 12px;
	}
	.top div {
		min-width: 0;
		flex: 1;
	}
	.top svg,
	.top p {
		color: var(--party-subtle);
	}
	.top p {
		margin-top: 6px;
		font-size: 15px;
	}
	h2 {
		font-size: 22px;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: auto;
	}
</style>
