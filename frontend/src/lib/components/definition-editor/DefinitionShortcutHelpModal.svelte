<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import EditorDialog from './EditorDialog.svelte';

	let { onClose }: { onClose: () => void } = $props();

	const mac = navigator.platform.toLowerCase().includes('mac');
	const main = mac ? '⌘' : 'Ctrl';
	const shift = mac ? '⇧' : 'Shift';
	const alt = mac ? '⌥' : 'Alt';
	const shortcuts = $derived([
		{ label: $messages.common.save, keys: [main, 'S'] },
		{ label: $messages.editor.undo, keys: [main, 'Z'] },
		{ label: $messages.editor.redo, keys: [main, 'Y'] },
		{ label: $messages.editor.previousQuestion, keys: [alt, '↑'] },
		{ label: $messages.editor.nextQuestion, keys: [alt, '↓'] },
		{ label: $messages.editor.addAfter, keys: [main, shift, 'A'] },
		{ label: $messages.editor.deleteQuestion, keys: [main, '⌫'] },
		{ label: $messages.editor.largePreview, keys: [main, shift, 'P'] },
		{ label: $messages.editor.advanced, keys: [main, ','] },
		{ label: $messages.editor.shortcuts, keys: ['?'] }
	]);
</script>

<EditorDialog title={$messages.editor.shortcuts} width={400} onclose={onClose}>
	<dl>
		{#each shortcuts as shortcut (shortcut.label)}
			<div>
				<dt>{shortcut.label}</dt>
				<dd>
					{#each shortcut.keys as key (key)}<kbd>{key}</kbd>{/each}
				</dd>
			</div>
		{/each}
	</dl>
</EditorDialog>

<style>
	div,
	dd {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	div {
		min-height: 32px;
		justify-content: space-between;
		font-weight: 500;
	}
	kbd {
		display: grid;
		min-width: 26px;
		height: 24px;
		border: 1px solid var(--ed-edge);
		border-radius: 6px;
		background: var(--ed-field);
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		padding: 0 6px;
		place-items: center;
	}
</style>
