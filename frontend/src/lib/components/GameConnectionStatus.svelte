<script lang="ts">
	import { messages } from '#lib/i18n.js';

	interface Props {
		connected?: boolean | null;
		connectionLabel?: string;
		showInline?: boolean;
		showDisconnectedChip?: boolean;
	}

	let {
		connected = null,
		connectionLabel = '',
		showInline = true,
		showDisconnectedChip = false
	}: Props = $props();

	const normalizedLabel = $derived.by(() => {
		if (connected === true) {
			return $messages.common.live;
		}
		if (connected === false) {
			return $messages.common.disconnected;
		}
		return connectionLabel.trim();
	});
	const hasLabel = $derived(Boolean(normalizedLabel));
	const showInlineStatus = $derived(showInline && hasLabel && !connected);
	const showStatusChip = $derived(showDisconnectedChip && hasLabel && !connected);
</script>

{#if showInlineStatus}
	<p class="page-subtitle mt-2">{$messages.common.connection}: {normalizedLabel}</p>
{/if}

{#if showStatusChip}
	<div class="chip">
		{normalizedLabel}
	</div>
{/if}

<style>
	.chip {
		position: fixed;
		bottom: 1rem;
		left: 1rem;
		z-index: 20;
		border-radius: 999px;
		background: var(--party-danger);
		color: var(--party-on-danger);
		padding: 0.5rem 1rem;
		font-size: 0.875rem;
		font-weight: 700;
	}
	:global(.game-stage) .chip {
		font-size: 28px;
	}
</style>
