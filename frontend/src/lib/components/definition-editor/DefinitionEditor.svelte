<script lang="ts">
	import 'iconify-icon';
	import { goto, replaceState } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { authLoaded, currentUser } from '#lib/auth-store.js';
	import { downloadBlob } from '#lib/browser-download.js';
	import { encodeDefinitionIdForPath } from '#lib/definition-paths.js';
	import { canEditDefinitionForUser } from '#lib/definition-permissions.js';
	import { readErrorDetail } from '#lib/http-errors.js';
	import { messages } from '#lib/i18n.js';
	import { normalizeDefinitionTheme } from '#lib/theme.js';
	import {
		dismissToast,
		showErrorToast,
		showStatusToast,
		showSuccessToast
	} from '#lib/toast-store.js';
	import DefinitionConfirmModal from './DefinitionConfirmModal.svelte';
	import DefinitionDetailsModal from './DefinitionDetailsModal.svelte';
	import DefinitionEditorToolbar from './DefinitionEditorToolbar.svelte';
	import DefinitionPreviewModal from './DefinitionPreviewModal.svelte';
	import DefinitionRoundModal from './DefinitionRoundModal.svelte';
	import DefinitionShortcutHelpModal from './DefinitionShortcutHelpModal.svelte';
	import DefinitionStepEditor from './DefinitionStepEditor.svelte';
	import DefinitionStepSorter from './DefinitionStepSorter.svelte';
	import DefinitionStepTemplateModal from './DefinitionStepTemplateModal.svelte';
	import EditorPreviewPane from './EditorPreviewPane.svelte';
	import GameOverview from './GameOverview.svelte';
	import TemplateGrid from './TemplateGrid.svelte';
	import {
		createDefinitionHistoryState,
		getUndoEntry,
		popRedoEntry,
		popUndoEntry,
		recordDefinitionHistoryChange,
		resetDefinitionHistory,
		serializeDefinition,
		type DefinitionHistoryEntry,
		type StepSelectionSnapshot
	} from './definition-history';
	import './editor.css';
	import { buildFlatSteps, createStepFromTemplate, type StepTemplateId } from './helpers';
	import { buildDefinitionPayload, createDefinitionId, freeId } from './payload';
	import { addMedia } from './step-edits';
	import type { EditorView } from './types';

	let { definitionId }: { definitionId?: string } = $props();

	type Dialog =
		| { type: 'details' | 'shortcuts' | 'preview' | 'delete-game' }
		| { type: 'round' | 'delete-round'; roundIndex: number }
		| { type: 'template'; roundIndex: number; stepIndex: number }
		| { type: 'undo'; entry: DefinitionHistoryEntry };

	/** Undoing something older than this asks first. */
	const UNDO_WITHOUT_ASKING_MS = 60_000;

	const stepKeys = new WeakMap<StepDefinition, string>();
	let stepKeyCounter = 0;

	let draft = $state<GameDefinition>(createEmptyDefinition());
	let persistedDefinitionId = $state('');
	let isNewDefinition = $state(true);
	let status = $state<'loading' | 'ready' | 'unavailable'>('ready');
	let view = $state<EditorView>('overview');
	let selectedStepKey = $state<string | null>(null);
	let titleToSelect = $state<string | null>(null);
	let showAdvancedFields = $state(false);
	let dialog = $state.raw<Dialog | null>(null);
	let saving = $state(false);
	let exporting = $state(false);
	let importing = $state(false);
	let uploadingStepId = $state<string | null>(null);
	let savedSnapshot = $state.raw('');
	let importInput = $state<HTMLInputElement>();

	const history = createDefinitionHistoryState();
	let canUndo = $state(false);
	let canRedo = $state(false);
	/** The "Question deleted" message, while its Undo still fits the game. */
	let deletedToast = '';

	const previewFits = new MediaQuery('min-width: 1280px', true);

	const flatSteps = $derived(buildFlatSteps(draft, getStepKey));
	const selectedPosition = $derived(
		Math.max(
			0,
			flatSteps.findIndex((item) => item.stepKey === selectedStepKey)
		)
	);
	const selected = $derived(flatSteps[selectedPosition] ?? null);
	const previewRound = $derived<RuntimeRoundState>({
		id: selected?.roundId ?? '',
		title: selected ? draft.rounds[selected.roundIndex].title : undefined,
		number: (selected?.roundIndex ?? 0) + 1,
		total: draft.rounds.length,
		step_number: (selected?.stepIndex ?? 0) + 1,
		step_total: selected ? draft.rounds[selected.roundIndex].steps.length : 0
	});
	const snapshot = $derived(serializeDefinition(draft));
	const saveState = $derived(
		saving ? 'saving' : snapshot === savedSnapshot ? 'saved' : ('idle' as const)
	);
	const canEdit = $derived(canEditDefinitionForUser(draft, $currentUser));
	const picksFirstQuestion = $derived(
		flatSteps.length === 0 &&
			(view === 'questions' || (isNewDefinition && draft.rounds.length <= 1))
	);

	onMount(loadEditor);

	$effect(() => {
		const selection = getSelection();
		if (!history.ready) return;
		if (snapshot !== history.lastDraftSnapshot && !history.suppressNextChange) {
			recordDefinitionHistoryChange(
				history,
				history.lastDraftSnapshot,
				snapshot,
				history.lastSelectionSnapshot,
				selection,
				$messages.editor.history
			);
		}
		history.lastDraftSnapshot = snapshot;
		history.lastSelectionSnapshot = selection;
		history.suppressNextChange = false;
		showHistoryState();
	});

	function showHistoryState() {
		canUndo = history.undoStack.length > 0;
		canRedo = history.redoStack.length > 0;
	}

	async function loadEditor() {
		if (!definitionId) {
			resetHistory();
			return;
		}
		isNewDefinition = false;
		persistedDefinitionId = definitionId;
		status = 'loading';
		const response = await request(
			`/api/v1/definitions/${encodeDefinitionIdForPath(definitionId)}`
		);
		if (!response?.ok) {
			status = 'unavailable';
			showErrorToast($messages.definitions.couldNotLoadDefinition(definitionId));
			return;
		}
		const loaded = (await response.json()) as GameDefinition;
		if (!canEditDefinitionForUser(loaded, $currentUser)) {
			status = 'unavailable';
			return;
		}
		draft = loaded;
		savedSnapshot = serializeDefinition(draft);
		resetHistory();
		status = 'ready';
	}

	/** `null` when the server cannot be reached. */
	async function request(url: string, init?: RequestInit) {
		try {
			return await fetch(url, init);
		} catch {
			return null;
		}
	}

	async function errorText(response: Response | null, fallback: string) {
		return (response && (await readErrorDetail(response))) || fallback;
	}

	function getStepKey(step: StepDefinition): string {
		let key = stepKeys.get(step);
		if (!key) {
			stepKeyCounter += 1;
			key = `step-key-${stepKeyCounter}`;
			stepKeys.set(step, key);
		}
		return key;
	}

	/** Swaps the whole game but keeps each question's key, so the open form stays where it is. */
	function replaceDraft(next: GameDefinition) {
		const identity = (roundId: string, step: StepDefinition) => JSON.stringify([roundId, step.id]);
		const keys = new Map(
			flatSteps.map((item) => [identity(item.roundId, item.step), item.stepKey])
		);
		draft = next;
		for (const round of draft.rounds) {
			for (const step of round.steps) {
				const id = identity(round.id, step);
				const key = keys.get(id);
				if (key) stepKeys.set(step, key);
				keys.delete(id);
			}
		}
	}

	// Undo and redo

	function getSelection(): StepSelectionSnapshot {
		return selected
			? { stepId: selected.step.id, roundIndex: selected.roundIndex, stepIndex: selected.stepIndex }
			: null;
	}

	function resetHistory() {
		resetDefinitionHistory(history, draft, getSelection());
		showHistoryState();
	}

	async function applyHistory(state: string, selection: StepSelectionSnapshot) {
		dismissToast(deletedToast);
		history.suppressNextChange = true;
		replaceDraft(JSON.parse(state));
		if (selection) {
			const at = draft.rounds[selection.roundIndex]?.steps[selection.stepIndex];
			const step = at?.id === selection.stepId ? at : findStep(selection.stepId);
			if (step) selectedStepKey = getStepKey(step);
		}
		await tick();
		history.suppressNextChange = false;
	}

	function findStep(stepId?: string) {
		return draft.rounds.flatMap((round) => round.steps).find((step) => step.id === stepId);
	}

	function requestUndo() {
		const entry = getUndoEntry(history);
		if (!entry) return;
		if (Date.now() - entry.createdAt > UNDO_WITHOUT_ASKING_MS) {
			dialog = { type: 'undo', entry };
			return;
		}
		undo(entry);
	}

	function undo(entry: DefinitionHistoryEntry) {
		dialog = null;
		if (popUndoEntry(history, entry)) void applyHistory(entry.before, entry.selectionBefore);
	}

	function redo() {
		const entry = popRedoEntry(history);
		if (entry) void applyHistory(entry.after, entry.selectionAfter);
	}

	// Rounds

	function createEmptyDefinition(): GameDefinition {
		return {
			id: '',
			title: $messages.definitions.untitledDefinition,
			description: '',
			visibility: 'private',
			theme: normalizeDefinitionTheme(),
			rounds: [createEmptyRound([])]
		};
	}

	function createEmptyRound(others: RoundDefinition[]): RoundDefinition {
		const number = others.length + 1;
		return {
			id: freeId(
				`round_${number}`,
				others.map((round) => round.id)
			),
			title: $messages.gameplay.roundNumber(number),
			steps: []
		};
	}

	function roundName(roundIndex: number) {
		return draft.rounds[roundIndex]?.title || $messages.gameplay.roundNumber(roundIndex + 1);
	}

	function addRound() {
		draft.rounds.push(createEmptyRound(draft.rounds));
		dialog = { type: 'round', roundIndex: draft.rounds.length - 1 };
	}

	function moveRound(roundIndex: number, direction: -1 | 1) {
		const target = roundIndex + direction;
		if (!draft.rounds[roundIndex] || !draft.rounds[target]) return;
		const [round] = draft.rounds.splice(roundIndex, 1);
		draft.rounds.splice(target, 0, round);
	}

	function requestRemoveRound(roundIndex: number) {
		if (draft.rounds[roundIndex]?.steps.length) dialog = { type: 'delete-round', roundIndex };
		else removeRound(roundIndex);
	}

	function removeRound(roundIndex: number) {
		dialog = null;
		draft.rounds.splice(roundIndex, 1);
		if (draft.rounds.length === 0) draft.rounds.push(createEmptyRound([]));
	}

	// Questions

	function openStep(stepKey: string) {
		selectedStepKey = stepKey;
		view = 'questions';
	}

	function selectRelativeStep(offset: -1 | 1) {
		const next = flatSteps[selectedPosition + offset];
		if (next) selectedStepKey = next.stepKey;
	}

	function pickTemplate(roundIndex: number, stepIndex = draft.rounds[roundIndex].steps.length) {
		dialog = { type: 'template', roundIndex, stepIndex };
	}

	function pickTemplateAfterSelected() {
		if (selected) pickTemplate(selected.roundIndex, selected.stepIndex + 1);
		else pickTemplate(draft.rounds.length - 1);
	}

	function addStep(templateId: StepTemplateId, roundIndex: number, stepIndex: number) {
		const steps = draft.rounds[roundIndex].steps;
		const step = createStepFromTemplate(roundIndex + 1, steps.length + 1, templateId);
		step.id = freeId(step.id, allStepIds());
		steps.splice(stepIndex, 0, step);
		dialog = null;
		const stepKey = getStepKey(steps[stepIndex]);
		titleToSelect = stepKey;
		openStep(stepKey);
	}

	function allStepIds() {
		return flatSteps.map((item) => item.step.id);
	}

	function moveStep(stepKey: string, roundIndex: number, stepIndex: number) {
		const from = flatSteps.find((item) => item.stepKey === stepKey);
		if (!from) return;
		const source = draft.rounds[from.roundIndex].steps;
		const target = draft.rounds[roundIndex].steps;
		const at = source === target && from.stepIndex < stepIndex ? stepIndex - 1 : stepIndex;
		if (source === target && at === from.stepIndex) return;
		const [step] = source.splice(from.stepIndex, 1);
		if (target.some((other) => other.id === step.id)) step.id = freeId(step.id, allStepIds());
		target.splice(at, 0, step);
		selectedStepKey = getStepKey(target[at]);
	}

	function removeStep(stepKey: string) {
		const position = flatSteps.findIndex((item) => item.stepKey === stepKey);
		const item = flatSteps[position];
		if (!item) return;
		const removed = $state.snapshot(item.step) as StepDefinition;
		const { roundId, roundIndex, stepIndex } = item;
		if (stepKey === selected?.stepKey) {
			selectedStepKey = (flatSteps[position + 1] ?? flatSteps[position - 1])?.stepKey ?? null;
		}
		draft.rounds[roundIndex].steps.splice(stepIndex, 1);

		dismissToast(deletedToast);
		deletedToast = showStatusToast($messages.editor.questionDeleted, {
			label: $messages.editor.undo,
			run: () => {
				// The game may have changed since; the question goes back as near as it can.
				const steps = (draft.rounds.find((round) => round.id === roundId) ?? draft.rounds.at(-1))
					?.steps;
				if (!steps) return;
				const at = Math.min(stepIndex, steps.length);
				steps.splice(at, 0, { ...removed, id: freeId(removed.id, allStepIds()) });
				selectedStepKey = getStepKey(steps[at]);
			}
		});
	}

	// Files and the server

	async function saveDefinition() {
		if (saving || status !== 'ready') return;
		draft.title = draft.title.trim() || $messages.definitions.untitledDefinition;
		await tick();
		saving = true;
		const sent = snapshot;
		const id =
			draft.id.trim() ||
			(isNewDefinition ? createDefinitionId(draft.title) : persistedDefinitionId);
		const response = await request(
			isNewDefinition
				? '/api/v1/definitions'
				: `/api/v1/definitions/${encodeDefinitionIdForPath(persistedDefinitionId)}`,
			{
				method: isNewDefinition ? 'POST' : 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(buildDefinitionPayload(draft, id))
			}
		);
		saving = false;
		if (!response?.ok) {
			showErrorToast(await errorText(response, $messages.definitions.couldNotSaveDefinition), {
				label: $messages.editor.retry,
				run: saveDefinition
			});
			return;
		}
		const saved = (await response.json()) as GameDefinition;
		const selection = getSelection();
		if (snapshot === sent) {
			replaceDraft(saved);
			const step = selection && draft.rounds[selection.roundIndex]?.steps[selection.stepIndex];
			if (step) selectedStepKey = getStepKey(step);
			savedSnapshot = serializeDefinition(draft);
			resetHistory();
		} else {
			// Typed on while saving: those changes stay, and are still to be saved.
			draft.id = saved.id;
		}
		persistedDefinitionId = saved.id;
		if (isNewDefinition) {
			isNewDefinition = false;
			// Only the address changes; loading the page again would close the open question.
			replaceState(`/definitions/${encodeDefinitionIdForPath(saved.id)}`, {});
		}
	}

	async function exportDefinition() {
		exporting = true;
		const response = await request(
			`/api/v1/definitions/${encodeDefinitionIdForPath(persistedDefinitionId)}/export`
		);
		exporting = false;
		if (!response?.ok) {
			showErrorToast(await errorText(response, $messages.definitions.couldNotExportDefinition));
			return;
		}
		downloadBlob(await response.blob(), `${persistedDefinitionId || 'definition'}.zip`);
		showSuccessToast($messages.definitions.definitionExported);
	}

	async function importDefinition(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		importing = true;
		const response = await request('/api/v1/definitions/import', {
			method: 'POST',
			headers: { 'Content-Type': file.type || 'application/zip' },
			body: file
		});
		importing = false;
		input.value = '';
		if (!response?.ok) {
			showErrorToast(await errorText(response, $messages.definitions.couldNotImportDefinition));
			return;
		}
		const imported = (await response.json()) as GameDefinition;
		showSuccessToast($messages.definitions.definitionImported);
		goto(`/definitions/${encodeDefinitionIdForPath(imported.id)}`);
	}

	async function uploadMedia(file: File, step: StepDefinition) {
		if (!step.media) addMedia(step, 'image');
		const { id, media } = step;
		if (!media) return;
		uploadingStepId = id;
		const response = await request(
			`/api/v1/media?kind=${media.type_}&filename=${encodeURIComponent(file.name)}`,
			{
				method: 'POST',
				headers: { 'Content-Type': file.type || 'application/octet-stream' },
				body: file
			}
		);
		uploadingStepId = null;
		if (!response?.ok) {
			showErrorToast(await errorText(response, $messages.editor.couldNotUpload));
			return;
		}
		const asset = (await response.json()) as MediaAsset;
		media.src = asset.public_url;
	}

	async function deleteDefinition() {
		dialog = null;
		const response = await request(
			`/api/v1/definitions/${encodeDefinitionIdForPath(persistedDefinitionId)}`,
			{ method: 'DELETE' }
		);
		if (response?.ok) goto('/definitions');
		else showErrorToast($messages.definitions.couldNotDeleteDefinition);
	}

	// Keyboard

	function isTextField(target: EventTarget | null) {
		return (
			target instanceof HTMLElement &&
			(target.isContentEditable || target.matches('input, textarea, select'))
		);
	}

	function handleShortcuts(event: KeyboardEvent) {
		if (dialog || status !== 'ready' || !$currentUser) return;
		const mac = navigator.platform.toLowerCase().includes('mac');
		const modifier = mac ? event.metaKey : event.ctrlKey;
		const key = event.key.toLowerCase();

		function run(action: () => void) {
			event.preventDefault();
			action();
		}

		if (modifier && !event.shiftKey && key === 'z') return run(requestUndo);
		if (modifier && (key === 'y' || (event.shiftKey && key === 'z'))) return run(redo);
		if (modifier && key === 's') return run(saveDefinition);
		if (modifier && event.shiftKey && key === 'p') {
			return run(() => {
				if (selected) dialog = { type: 'preview' };
			});
		}
		if (isTextField(event.target)) return;
		if (modifier && event.shiftKey && key === 'a') return run(pickTemplateAfterSelected);
		if (modifier && key === ',') return run(() => (showAdvancedFields = !showAdvancedFields));
		if (modifier && (key === 'backspace' || key === 'delete')) {
			return run(() => {
				// The overview has no open question; deleting one there needs its own button.
				if (selected && view === 'questions') removeStep(selected.stepKey);
			});
		}
		if (event.altKey && key === 'arrowup') return run(() => selectRelativeStep(-1));
		if (event.altKey && key === 'arrowdown') return run(() => selectRelativeStep(1));
		if (!event.metaKey && !event.ctrlKey && !event.altKey && key === '?') {
			run(() => (dialog = { type: 'shortcuts' }));
		}
	}

	function closeDialog() {
		dialog = null;
	}
</script>

<svelte:window onkeydown={handleShortcuts} />

{#snippet message(title: string, links: { label: string; href: string }[])}
	<div class="message">
		<h1>{title}</h1>
		<div class="ed-line">
			{#each links as link, index (link.href)}
				<a class={['ed-btn', { fill: index === 0 }]} href={link.href}>{link.label}</a>
			{/each}
		</div>
	</div>
{/snippet}

<div class="ed ed-page">
	{#if $authLoaded && !$currentUser}
		{@render message($messages.editor.logInToMakeGames, [
			{ label: $messages.auth.login, href: '/login' }
		])}
	{:else if status === 'unavailable'}
		{@render message($messages.editor.cannotEdit, [
			{ label: $messages.common.manageDefinitions, href: '/definitions' },
			{ label: $messages.common.home, href: '/' }
		])}
	{:else}
		<DefinitionEditorToolbar
			title={draft.title}
			{view}
			{saveState}
			{exporting}
			{importing}
			disabled={status !== 'ready'}
			{canUndo}
			{canRedo}
			onViewChange={(next) => (view = next)}
			onTitleChange={(title) => (draft.title = title)}
			onUndo={requestUndo}
			onRedo={redo}
			onOpenDetails={() => (dialog = { type: 'details' })}
			onOpenShortcuts={() => (dialog = { type: 'shortcuts' })}
			onSave={saveDefinition}
			onExport={isNewDefinition ? undefined : exportDefinition}
			onImport={() => importInput?.click()}
			onDelete={!isNewDefinition && canEdit ? () => (dialog = { type: 'delete-game' }) : undefined}
		/>
		<input
			bind:this={importInput}
			class="hidden"
			type="file"
			accept=".zip,application/zip"
			aria-label={$messages.editor.importZip}
			onchange={importDefinition}
		/>

		{#if status === 'loading'}
			<div class="loading" role="status" aria-label={$messages.editor.loading}>
				{#each [88, 68, 80, 54] as width (width)}<i style:width={`${width}%`}></i>{/each}
			</div>
		{:else if picksFirstQuestion}
			<div class="first">
				<h2>{$messages.editor.pickFirstQuestion}</h2>
				<TemplateGrid onselect={(templateId) => addStep(templateId, 0, 0)} />
				{#if isNewDefinition}
					<button
						class="ed-btn"
						type="button"
						disabled={importing}
						onclick={() => importInput?.click()}
					>
						<iconify-icon icon="fluent:arrow-upload-16-filled"></iconify-icon>
						{importing ? $messages.editor.importing : $messages.editor.importZip}
					</button>
				{/if}
			</div>
		{:else if view === 'overview'}
			<GameOverview
				rounds={draft.rounds}
				{flatSteps}
				selectedStepKey={selected?.stepKey ?? null}
				onOpenStep={openStep}
				onAddStep={pickTemplate}
				onRemoveStep={removeStep}
				onAddRound={addRound}
				onEditRound={(roundIndex) => (dialog = { type: 'round', roundIndex })}
				onMoveRound={moveRound}
				onRemoveRound={requestRemoveRound}
				onMoveStep={moveStep}
			/>
		{:else if selected}
			<div class={['workspace', { 'with-preview': previewFits.current }]}>
				<DefinitionStepSorter
					rounds={draft.rounds}
					{flatSteps}
					selectedStepKey={selected.stepKey}
					onSelectStep={(stepKey) => (selectedStepKey = stepKey)}
					onAddStep={pickTemplate}
					onAddStepAfterSelected={pickTemplateAfterSelected}
					onAddRound={addRound}
					onEditRound={(roundIndex) => (dialog = { type: 'round', roundIndex })}
					onMoveRound={moveRound}
					onRemoveRound={requestRemoveRound}
					onMoveStep={moveStep}
				/>
				<DefinitionStepEditor
					item={selected}
					roundLabel={roundName(selected.roundIndex)}
					roundLength={draft.rounds[selected.roundIndex].steps.length}
					hasPrevious={selectedPosition > 0}
					hasNext={selectedPosition < flatSteps.length - 1}
					{showAdvancedFields}
					uploading={uploadingStepId === selected.step.id}
					previewButton={!previewFits.current}
					selectTitle={titleToSelect === selected.stepKey}
					onPrevious={() => selectRelativeStep(-1)}
					onNext={() => selectRelativeStep(1)}
					onAdvancedChange={(show) => (showAdvancedFields = show)}
					onPreview={() => (dialog = { type: 'preview' })}
					onAddAfter={pickTemplateAfterSelected}
					onRemove={() => removeStep(selected.stepKey)}
					onUploadMedia={uploadMedia}
					onTitleSelected={() => (titleToSelect = null)}
				/>
				{#if previewFits.current}
					<EditorPreviewPane
						step={selected.step}
						round={previewRound}
						theme={draft.theme}
						onEnlarge={() => (dialog = { type: 'preview' })}
					/>
				{/if}
			</div>
		{/if}
	{/if}
</div>

{#if dialog?.type === 'details'}
	<DefinitionDetailsModal
		details={{
			description: draft.description ?? '',
			visibility: draft.visibility ?? 'private',
			theme: normalizeDefinitionTheme(draft.theme),
			id: draft.id
		}}
		{isNewDefinition}
		onClose={closeDialog}
		onSave={(details) => {
			Object.assign(draft, details);
			closeDialog();
		}}
	/>
{:else if dialog?.type === 'round'}
	{@const round = draft.rounds[dialog.roundIndex]}
	<DefinitionRoundModal
		title={round.title ?? ''}
		id={round.id}
		showId={showAdvancedFields}
		onClose={closeDialog}
		onSave={(title, id) => {
			round.title = title;
			round.id = id;
			closeDialog();
		}}
	/>
{:else if dialog?.type === 'template'}
	{@const { roundIndex, stepIndex } = dialog}
	<DefinitionStepTemplateModal
		rounds={draft.rounds}
		{roundIndex}
		onRoundChange={(next) => pickTemplate(next)}
		onClose={closeDialog}
		onSelectTemplate={(templateId) => addStep(templateId, roundIndex, stepIndex)}
	/>
{:else if dialog?.type === 'preview' && selected}
	<DefinitionPreviewModal
		step={selected.step}
		number={selected.globalIndex + 1}
		round={previewRound}
		theme={draft.theme}
		onPrevious={selectedPosition > 0 ? () => selectRelativeStep(-1) : undefined}
		onNext={selectedPosition < flatSteps.length - 1 ? () => selectRelativeStep(1) : undefined}
		onClose={closeDialog}
	/>
{:else if dialog?.type === 'shortcuts'}
	<DefinitionShortcutHelpModal onClose={closeDialog} />
{:else if dialog?.type === 'delete-round'}
	{@const { roundIndex } = dialog}
	<DefinitionConfirmModal
		title={$messages.editor.deleteRoundTitle(roundName(roundIndex))}
		message={$messages.editor.deleteRoundMessage(draft.rounds[roundIndex].steps.length)}
		confirmLabel={$messages.editor.deleteRoundConfirm}
		onClose={closeDialog}
		onConfirm={() => removeRound(roundIndex)}
	/>
{:else if dialog?.type === 'delete-game'}
	<DefinitionConfirmModal
		title={$messages.definitions.deleteDefinition}
		message={$messages.definitions.deleteDefinitionMessage}
		confirmLabel={$messages.definitions.deleteDefinition}
		onClose={closeDialog}
		onConfirm={deleteDefinition}
	/>
{:else if dialog?.type === 'undo'}
	{@const { entry } = dialog}
	<DefinitionConfirmModal
		title={$messages.editor.history.confirmUndoTitle}
		message={$messages.editor.history.confirmUndoMessage(entry.description)}
		confirmLabel={$messages.editor.history.confirmUndoLabel}
		destructive={false}
		onClose={closeDialog}
		onConfirm={() => undo(entry)}
	/>
{/if}

<style>
	.ed-page {
		display: flex;
		width: 100%;
		height: 100dvh;
		min-height: 0;
		flex-direction: column;
		background: var(--party-bg-a);
	}
	.workspace {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: 264px minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
	}
	.with-preview {
		grid-template-columns: 264px minmax(0, 1fr) clamp(380px, 32vw, 640px);
	}
	.message {
		display: grid;
		gap: 16px;
		margin: auto;
		padding: 24px;
		justify-items: center;
		text-align: center;
	}
	.message h1 {
		font-size: 24px;
		font-weight: 700;
	}
	.loading {
		display: grid;
		width: min(640px, 100%);
		gap: 14px;
		margin: auto;
		padding: 24px;
	}
	.loading i {
		height: 14px;
		border-radius: 6px;
		animation: pulse 1.2s ease-in-out infinite alternate;
		background: var(--ed-control);
	}
	@keyframes pulse {
		to {
			opacity: 0.45;
		}
	}
	.first {
		display: grid;
		width: min(672px, 100%);
		gap: 20px;
		margin: auto;
		overflow-y: auto;
		padding: 16px;
		justify-items: center;
	}
	.first > :global(.templates) {
		width: 100%;
	}
	.first h2 {
		font-size: 24px;
		font-weight: 700;
	}
	@media (prefers-reduced-motion: reduce) {
		.loading i {
			animation: none;
		}
	}
	@media (max-width: 1023px) {
		.workspace {
			grid-template-columns: 220px minmax(0, 1fr);
		}
	}
	@media (max-width: 767px) {
		.workspace {
			grid-template-columns: minmax(0, 1fr);
		}
		.workspace > :global(nav) {
			display: none;
		}
	}
</style>
