<script lang="ts">
	import 'iconify-icon';
	import { tick } from 'svelte';
	import AppMark from '#lib/components/AppMark.svelte';
	import { messages } from '#lib/i18n.js';
	import EditorMenu from './EditorMenu.svelte';
	import Segmented from './Segmented.svelte';
	import type { EditorView } from './types';

	type Props = {
		title: string;
		view: EditorView;
		saveState: 'idle' | 'saving' | 'saved';
		exporting: boolean;
		importing: boolean;
		/** Nothing can be edited: still loading, or not allowed. */
		disabled: boolean;
		canUndo: boolean;
		canRedo: boolean;
		onViewChange: (view: EditorView) => void;
		onTitleChange: (value: string) => void;
		onUndo: () => void;
		onRedo: () => void;
		onOpenDetails: () => void;
		onOpenShortcuts: () => void;
		onSave: () => void;
		/** Missing until the game has been saved once. */
		onExport?: () => void;
		onImport: () => void;
		onDelete?: () => void;
	};

	let {
		title,
		view,
		saveState,
		exporting,
		importing,
		disabled,
		canUndo,
		canRedo,
		onViewChange,
		onTitleChange,
		onUndo,
		onRedo,
		onOpenDetails,
		onOpenShortcuts,
		onSave,
		onExport,
		onImport,
		onDelete
	}: Props = $props();

	let editingTitle = $state(false);
	let titleInput = $state<HTMLInputElement>();

	async function startTitleEdit() {
		editingTitle = true;
		await tick();
		titleInput?.focus();
		titleInput?.select();
	}

	function finishTitleEdit() {
		editingTitle = false;
		onTitleChange(title.trim() || $messages.definitions.untitledDefinition);
	}

	const menuItems = $derived([
		{
			label: exporting ? $messages.editor.exporting : $messages.editor.exportZip,
			icon: 'fluent:arrow-download-16-filled',
			disabled: !onExport || exporting || disabled,
			onclick: () => onExport?.()
		},
		{
			label: importing ? $messages.editor.importing : $messages.editor.importZip,
			icon: 'fluent:arrow-upload-16-filled',
			disabled: importing,
			onclick: onImport
		},
		{
			label: $messages.editor.shortcuts,
			icon: 'fluent:keyboard-16-filled',
			hint: '?',
			onclick: onOpenShortcuts
		},
		...(onDelete
			? [
					null,
					{
						label: $messages.definitions.deleteDefinition,
						icon: 'fluent:delete-16-filled',
						danger: true,
						onclick: onDelete
					}
				]
			: [])
	]);
</script>

<header>
	<div class="name">
		<a class="home" href="/" aria-label={$messages.common.home}><AppMark size={30} /></a>
		<a class="library" href="/definitions">{$messages.common.manageDefinitions}</a>
		<a
			class="ed-btn ghost icon back"
			href="/definitions"
			aria-label={$messages.common.manageDefinitions}
		>
			<iconify-icon icon="fluent:chevron-left-16-filled"></iconify-icon>
		</a>
		<span class="slash" aria-hidden="true">/</span>
		{#if editingTitle}
			<input
				bind:this={titleInput}
				class="ed-input"
				aria-label={$messages.editor.gameName}
				value={title}
				oninput={(event) => onTitleChange(event.currentTarget.value)}
				onblur={finishTitleEdit}
				onkeydown={(event) => {
					if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
				}}
			/>
		{:else}
			<h1>
				<button
					type="button"
					{disabled}
					title={$messages.editor.renameGame}
					onclick={startTitleEdit}
				>
					<span>{title || $messages.definitions.untitledDefinition}</span>
					<iconify-icon icon="fluent:edit-16-regular"></iconify-icon>
				</button>
			</h1>
		{/if}
	</div>

	<div class="views">
		<Segmented
			label={$messages.editor.view}
			value={view}
			grow
			onselect={onViewChange}
			options={[
				{ value: 'overview', label: $messages.editor.overview, icon: 'fluent:table-16-filled' },
				{
					value: 'questions',
					label: $messages.editor.questions,
					icon: 'fluent:text-bullet-list-16-filled'
				}
			]}
		/>
	</div>

	<div class="actions">
		<button
			class="ed-btn ghost icon"
			type="button"
			aria-label={$messages.editor.undo}
			title={$messages.editor.undo}
			disabled={!canUndo}
			onclick={onUndo}
		>
			<iconify-icon icon="fluent:arrow-undo-16-filled"></iconify-icon>
		</button>
		<button
			class="ed-btn ghost icon redo"
			type="button"
			aria-label={$messages.editor.redo}
			title={$messages.editor.redo}
			disabled={!canRedo}
			onclick={onRedo}
		>
			<iconify-icon icon="fluent:arrow-redo-16-filled"></iconify-icon>
		</button>
		<button
			class="ed-btn details"
			type="button"
			{disabled}
			aria-label={$messages.editor.gameDetails}
			title={$messages.editor.gameDetails}
			onclick={onOpenDetails}
		>
			<iconify-icon icon="fluent:options-16-filled"></iconify-icon>
			<span>{$messages.editor.gameDetails}</span>
		</button>
		<EditorMenu label={$messages.editor.more} items={menuItems} />
		<button
			class="ed-btn fill save"
			type="button"
			disabled={disabled || saveState === 'saving'}
			onclick={onSave}
		>
			{#if saveState === 'saved'}
				<iconify-icon icon="fluent:checkmark-16-filled"></iconify-icon>
			{/if}
			{saveState === 'saving'
				? $messages.editor.saving
				: saveState === 'saved'
					? $messages.editor.saved
					: $messages.common.save}
		</button>
	</div>
</header>

<style>
	header {
		display: grid;
		min-height: 56px;
		flex-shrink: 0;
		align-items: center;
		gap: 12px;
		border-bottom: 1px solid var(--ed-line);
		background: var(--party-surface-strong);
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		padding: 0 16px;
	}
	.name,
	.actions {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 8px;
	}
	.actions {
		justify-content: flex-end;
	}
	.home {
		display: flex;
		border-radius: 8px;
	}
	.library {
		color: var(--party-subtle);
		font-weight: 500;
		margin-left: 2px;
		white-space: nowrap;
	}
	.library:hover {
		color: var(--party-ink);
	}
	.slash {
		color: var(--party-subtle);
	}
	h1 {
		min-width: 0;
	}
	h1 button {
		display: flex;
		max-width: 100%;
		align-items: center;
		gap: 10px;
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 700;
	}
	h1 span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	h1 iconify-icon {
		color: var(--party-subtle);
	}
	.name input {
		max-width: 22rem;
		font-family: var(--font-display);
		font-size: 17px;
		font-weight: 700;
	}
	.save {
		min-width: 68px;
	}
	.back {
		display: none;
	}
	@media (max-width: 1279px) {
		.library,
		.slash {
			display: none;
		}
	}
	@media (max-width: 1100px) {
		.details {
			width: 32px;
			padding: 0;
		}
		.details span {
			display: none;
		}
	}
	@media (max-width: 767px) {
		header {
			gap: 4px 8px;
			grid-template-columns: minmax(0, 1fr) auto;
			padding: 6px 10px 10px;
		}
		.views {
			grid-area: 2 / 1 / 3 / 3;
		}
		.home,
		.redo {
			display: none;
		}
		.back {
			display: inline-flex;
		}
		.name,
		.actions {
			gap: 2px;
		}
		.details {
			width: 40px;
			border-color: transparent;
		}
		h1 iconify-icon {
			display: none;
		}
		h1 button {
			min-height: 40px;
			font-size: 18px;
		}
	}
</style>
