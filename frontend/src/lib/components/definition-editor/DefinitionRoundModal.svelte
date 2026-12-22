<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import EditorDialog from './EditorDialog.svelte';

	let {
		title,
		id,
		showId,
		onClose,
		onSave
	}: {
		title: string;
		id: string;
		showId: boolean;
		onClose: () => void;
		onSave: (title: string, id: string) => void;
	} = $props();

	// The dialog edits copies; closing it leaves the round as it was.
	// svelte-ignore state_referenced_locally
	let draftTitle = $state(title);
	// svelte-ignore state_referenced_locally
	let draftId = $state(id);
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		onSave(draftTitle, draftId);
	}}
	id="round-form"
	class="hidden"
></form>
<EditorDialog title={$messages.editor.round} onclose={onClose}>
	<label class="ed-field">
		<span class="ed-label">{$messages.editor.name}</span>
		<input class="ed-input" form="round-form" data-autofocus bind:value={draftTitle} />
	</label>
	{#if showId}
		<label class="ed-field">
			<span class="ed-label">{$messages.editor.roundId}</span>
			<input class="ed-input" form="round-form" bind:value={draftId} />
		</label>
	{/if}
	{#snippet footer()}
		<button type="button" class="ed-btn ghost" onclick={onClose}>{$messages.common.cancel}</button>
		<button type="submit" form="round-form" class="ed-btn fill">{$messages.editor.done}</button>
	{/snippet}
</EditorDialog>
