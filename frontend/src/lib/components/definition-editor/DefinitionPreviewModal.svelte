<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import { definitionThemeStyle, type DefinitionTheme } from '#lib/theme.js';
	import { dialogFocus, keepTabInside } from './dialog-focus';
	import './editor.css';
	import { buildRuntimePreviewStep } from './helpers';
	import { modalPortal } from './modalPortal';
	import PhonePreview from './PhonePreview.svelte';
	import Segmented from './Segmented.svelte';
	import TvPreview from './TvPreview.svelte';

	let {
		step,
		number,
		round,
		theme,
		onPrevious,
		onNext,
		onClose
	}: {
		step: StepDefinition;
		number: number;
		round: RuntimeRoundState;
		theme?: DefinitionTheme | null;
		onPrevious?: () => void;
		onNext?: () => void;
		onClose: () => void;
	} = $props();

	let screen = $state<'tv' | 'phone'>('tv');
	let restarts = $state(0);
	const runtimeStep = $derived.by(() => {
		restarts;
		return buildRuntimePreviewStep(step);
	});

	function handleKeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		// The editor would answer the same keys.
		event.stopPropagation();
		keepTabInside(event);
		if (event.key === 'Escape') onClose();
		else if (event.altKey && event.key === 'ArrowUp') onPrevious?.();
		else if (event.altKey && event.key === 'ArrowDown') onNext?.();
		else return;
		event.preventDefault();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	use:modalPortal
	class="ed backdrop"
	role="dialog"
	aria-modal="true"
	aria-label={$messages.common.preview}
	tabindex="-1"
	onkeydown={handleKeydown}
	{@attach dialogFocus}
>
	<header>
		<button
			class="ed-btn ghost icon"
			type="button"
			aria-label={$messages.editor.previousQuestion}
			disabled={!onPrevious}
			onclick={onPrevious}
		>
			<iconify-icon icon="fluent:chevron-left-16-filled"></iconify-icon>
		</button>
		<h2>{number}. {step.title || $messages.editor.untitledStep}</h2>
		<button
			class="ed-btn ghost icon"
			type="button"
			aria-label={$messages.editor.nextQuestion}
			disabled={!onNext}
			onclick={onNext}
		>
			<iconify-icon icon="fluent:chevron-right-16-filled"></iconify-icon>
		</button>
		<div class="tools">
			<Segmented
				label={$messages.common.preview}
				value={screen}
				options={[
					{ value: 'tv', label: $messages.editor.tv },
					{ value: 'phone', label: $messages.editor.phone }
				]}
				onselect={(next) => (screen = next)}
			/>
			<button class="ed-btn restart" type="button" onclick={() => (restarts += 1)}>
				<iconify-icon icon="fluent:arrow-counterclockwise-16-filled"></iconify-icon>
				<span>{$messages.editor.restartTimer}</span>
			</button>
			<button
				class="ed-btn ghost icon"
				type="button"
				aria-label={$messages.common.close}
				onclick={onClose}
			>
				<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
			</button>
		</div>
	</header>
	<div class="stage" style={definitionThemeStyle(theme)}>
		{#key `${step.id}:${restarts}`}
			{#if screen === 'tv'}
				<div class="tv"><TvPreview step={runtimeStep} {round} /></div>
			{:else}
				<PhonePreview step={runtimeStep} />
			{/if}
		{/key}
	</div>
</div>

<style>
	.backdrop {
		outline: none !important;
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		flex-direction: column;
		gap: 12px;
		background: var(--party-bg-a);
		padding: 12px 24px 24px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}
	h2 {
		min-width: 0;
		overflow: hidden;
		font-family: var(--font-body);
		font-size: 14px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-left: auto;
	}
	.stage {
		display: grid;
		min-height: 0;
		flex: 1;
		place-items: center;
		grid-template-rows: minmax(0, 1fr);
	}
	.stage :global(.room) {
		height: 100%;
	}
	.tv {
		width: min(100%, calc((100dvh - 90px) * 16 / 9));
	}
	@media (max-width: 767px) {
		.backdrop {
			padding: 8px 12px 12px;
		}
		h2 {
			flex: 1;
			text-align: center;
		}
		.tools {
			width: 100%;
			justify-content: center;
		}
		.restart {
			width: 40px;
			padding: 0;
		}
		.restart span {
			display: none;
		}
	}
</style>
