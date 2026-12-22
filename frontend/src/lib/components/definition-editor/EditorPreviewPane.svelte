<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import { definitionThemeStyle, type DefinitionTheme } from '#lib/theme.js';
	import { buildRuntimePreviewStep } from './helpers';
	import PhonePreview from './PhonePreview.svelte';
	import TvPreview from './TvPreview.svelte';

	let {
		step,
		round,
		theme,
		onEnlarge
	}: {
		step: StepDefinition;
		round: RuntimeRoundState;
		theme?: DefinitionTheme | null;
		onEnlarge: () => void;
	} = $props();

	let restarts = $state(0);
	const runtimeStep = $derived.by(() => {
		// A restart needs a new start time.
		restarts;
		return buildRuntimePreviewStep(step);
	});
</script>

<aside aria-label={$messages.common.preview}>
	<header>
		<h2>{$messages.common.preview}</h2>
		<button
			class="ed-btn ghost icon"
			type="button"
			aria-label={$messages.editor.restartTimer}
			title={$messages.editor.restartTimer}
			onclick={() => (restarts += 1)}
		>
			<iconify-icon icon="fluent:arrow-counterclockwise-16-filled"></iconify-icon>
		</button>
		<button
			class="ed-btn ghost icon"
			type="button"
			aria-label={$messages.editor.largePreview}
			title={$messages.editor.largePreview}
			onclick={onEnlarge}
		>
			<iconify-icon icon="fluent:arrow-maximize-16-regular"></iconify-icon>
		</button>
	</header>
	<div class="screens" style={definitionThemeStyle(theme)}>
		{#key `${step.id}:${restarts}`}
			<TvPreview step={runtimeStep} {round} />
			<PhonePreview step={runtimeStep} />
		{/key}
	</div>
</aside>

<style>
	aside {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 8px;
		border-left: 1px solid var(--ed-line);
		background: color-mix(in srgb, var(--party-bg-a), var(--party-media-bg) 6%);
		padding: 8px 16px 16px;
	}
	:global([data-color-mode='dark']) aside {
		background: var(--party-media-deep);
	}
	header {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	h2 {
		flex: 1;
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 700;
	}
	.screens {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 16px;
	}
</style>
