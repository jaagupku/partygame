<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import EditorDialog from './EditorDialog.svelte';

	let {
		title,
		message,
		confirmLabel,
		destructive = true,
		onClose,
		onConfirm
	}: {
		title: string;
		message: string;
		confirmLabel: string;
		destructive?: boolean;
		onClose: () => void;
		onConfirm: () => void;
	} = $props();
</script>

<EditorDialog {title} onclose={onClose}>
	<p>{message}</p>
	{#snippet footer()}
		<button type="button" class="ed-btn ghost" onclick={onClose}>{$messages.common.cancel}</button>
		<button
			type="button"
			class={['ed-btn', destructive ? 'danger-fill' : 'fill']}
			data-autofocus
			onclick={onConfirm}
		>
			{confirmLabel}
		</button>
	{/snippet}
</EditorDialog>

<style>
	p {
		color: var(--party-subtle);
		font-size: 14px;
	}
</style>
