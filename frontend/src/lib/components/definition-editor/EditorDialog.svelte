<script lang="ts">
	import 'iconify-icon';
	import type { Snippet } from 'svelte';
	import { messages } from '#lib/i18n.js';
	import { dialogFocus, keepTabInside } from './dialog-focus';
	import './editor.css';
	import { modalPortal } from './modalPortal';

	let {
		title,
		width = 460,
		onclose,
		children,
		footer
	}: {
		title: string;
		width?: number;
		onclose: () => void;
		children?: Snippet;
		footer?: Snippet;
	} = $props();

	const id = $props.id();

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		// The editor's own shortcuts would change the game behind the dialog.
		event.stopPropagation();
		if (event.key === 'Escape') {
			onclose();
			return;
		}
		keepTabInside(event);
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div use:modalPortal class="scrim">
	<div
		class="ed dialog"
		role="dialog"
		aria-modal="true"
		aria-labelledby={id}
		tabindex="-1"
		style:max-width={`${width}px`}
		onkeydown={handleKeydown}
		{@attach dialogFocus}
	>
		<header>
			<h2 {id}>{title}</h2>
			<button
				class="ed-btn ghost icon"
				type="button"
				aria-label={$messages.common.close}
				onclick={onclose}
			>
				<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
			</button>
		</header>
		{#if children}<div class="body">{@render children()}</div>{/if}
		{#if footer}<footer>{@render footer()}</footer>{/if}
	</div>
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		overflow-y: auto;
		background: var(--party-scrim);
		padding: 16px;
		place-items: center;
	}
	.dialog {
		width: 100%;
		border: 1px solid var(--ed-edge);
		border-radius: 16px;
		background: var(--party-surface-strong);
		box-shadow: 0 24px 60px var(--party-shadow);
		outline: none !important;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 16px 14px 12px 20px;
	}
	h2 {
		min-width: 0;
		font-size: 20px;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 0 20px 20px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		border-top: 1px solid var(--ed-line);
		padding: 12px 20px;
	}
</style>
