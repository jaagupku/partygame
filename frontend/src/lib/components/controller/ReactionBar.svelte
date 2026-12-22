<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { CONTROLLER_REACTIONS, type ReactionEmoji, type ReactionOption } from '#lib/reactions.js';

	interface ReactionBarProps {
		connected: boolean;
		onReact: (reaction: ReactionEmoji) => void;
	}

	let { connected, onReact }: ReactionBarProps = $props();
	let selectedReaction = $state<ReactionOption>(CONTROLLER_REACTIONS[0]);
	let chooserOpen = $state(false);

	function sendSelectedReaction() {
		if (!connected) {
			return;
		}
		onReact(selectedReaction.emoji);
	}

	function selectReaction(reaction: ReactionOption) {
		if (!connected) {
			return;
		}
		selectedReaction = reaction;
		chooserOpen = false;
		onReact(reaction.emoji);
	}

	function toggleChooser() {
		if (!connected) {
			return;
		}
		chooserOpen = !chooserOpen;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			chooserOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<section class="reaction-dock" aria-label={$messages.gameplay.reactionBarTitle}>
	{#if chooserOpen}
		<div class="reaction-menu" role="menu" aria-label={$messages.gameplay.chooseReaction}>
			{#each CONTROLLER_REACTIONS as reaction (reaction.id)}
				<button
					type="button"
					class="reaction-option"
					class:selected={reaction.id === selectedReaction.id}
					role="menuitem"
					disabled={!connected}
					onclick={() => selectReaction(reaction)}
					aria-label={$messages.gameplay.reactionLabels[reaction.id]}
				>
					{reaction.emoji}
				</button>
			{/each}
		</div>
	{/if}
	<div class="reaction-buttons">
		<button
			type="button"
			class="reaction-primary"
			disabled={!connected}
			onclick={sendSelectedReaction}
			aria-label={$messages.gameplay.sendSelectedReaction(
				$messages.gameplay.reactionLabels[selectedReaction.id]
			)}
		>
			{selectedReaction.emoji}
		</button>
		<button
			type="button"
			class="reaction-chooser"
			disabled={!connected}
			onclick={toggleChooser}
			aria-label={$messages.gameplay.chooseReaction}
			aria-expanded={chooserOpen}
		>
			<svg viewBox="0 0 24 24" class:open={chooserOpen} aria-hidden="true">
				<path d="M6 15l6-6 6 6" />
			</svg>
		</button>
	</div>
</section>

<style>
	.reaction-dock {
		position: relative;
	}
	.reaction-buttons {
		display: flex;
		height: 64px;
		align-items: center;
		border-radius: 999px;
		background: var(--party-surface);
		padding-left: 6px;
	}
	.reaction-primary {
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: var(--party-muted-control);
		font-size: 28px;
		line-height: 1;
		touch-action: manipulation;
		transition: transform 100ms ease;
	}
	.reaction-primary:active:enabled,
	.reaction-option:active:enabled {
		transform: scale(0.88);
	}
	.reaction-chooser {
		display: grid;
		width: 42px;
		height: 64px;
		place-items: center;
	}
	svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: var(--party-subtle);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 150ms ease;
	}
	.open {
		transform: rotate(180deg);
	}
	.reaction-menu {
		position: absolute;
		right: 0;
		bottom: calc(100% + 12px);
		display: flex;
		gap: 4px;
		border-radius: 22px;
		background: var(--party-raised-surface);
		box-shadow: 0 16px 40px var(--party-shadow);
		padding: 8px;
	}
	.reaction-option {
		width: 48px;
		height: 50px;
		border-radius: 14px;
		font-size: 28px;
		line-height: 1;
	}
	.selected {
		background: var(--party-muted-control);
	}
	button:disabled {
		cursor: default;
		opacity: 0.45;
	}
</style>
