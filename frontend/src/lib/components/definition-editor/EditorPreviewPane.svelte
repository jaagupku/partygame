<script lang="ts">
	import 'iconify-icon';
	import PlayerInputPanel from '#lib/components/controller/PlayerInputPanel.svelte';
	import StepScreen from '#lib/components/tv/StepScreen.svelte';
	import GameStage from '#lib/stage/GameStage.svelte';
	import { messages } from '#lib/i18n.js';
	import { definitionThemeStyle, type DefinitionTheme } from '#lib/theme.js';

	type PreviewMode = 'display' | 'controller';

	type Props = {
		step?: RuntimeStepState;
		countdown: number;
		theme?: DefinitionTheme | null;
		title?: string;
		height?: string;
		minHeight?: string;
	};

	let {
		step,
		countdown,
		theme,
		title,
		height = 'min(44rem, calc(100vh - 13rem))',
		minHeight = '28rem'
	}: Props = $props();

	let previewResetKey = $state(0);
	let previewMode = $state<PreviewMode>('display');

	function resetPreviewTimer() {
		previewResetKey += 1;
	}

	function noop() {}
</script>

<div
	class="editor-preview-pane"
	style={`--editor-preview-height: ${height}; --editor-preview-min-height: ${minHeight}; ${definitionThemeStyle(theme)}`}
>
	<div class="editor-preview-toolbar">
		<div class="min-w-0">
			<p class="theme-text text-sm font-bold">
				{title ??
					(previewMode === 'display'
						? $messages.editor.displayPreview
						: $messages.editor.controllerPreview)}
			</p>
			<div class="editor-preview-toggle" aria-label={$messages.common.preview}>
				<button
					type="button"
					class:preview-mode-active={previewMode === 'display'}
					aria-pressed={previewMode === 'display'}
					onclick={() => (previewMode = 'display')}
				>
					<iconify-icon icon="fluent:desktop-16-filled"></iconify-icon>
					{$messages.editor.displayPreviewModeDisplay}
				</button>
				<button
					type="button"
					class:preview-mode-active={previewMode === 'controller'}
					aria-pressed={previewMode === 'controller'}
					onclick={() => (previewMode = 'controller')}
				>
					<iconify-icon icon="fluent:phone-16-filled"></iconify-icon>
					{$messages.editor.displayPreviewModeController}
				</button>
			</div>
		</div>
		{#if previewMode === 'display'}
			<button
				type="button"
				class="theme-surface inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold"
				onclick={resetPreviewTimer}
			>
				<iconify-icon icon="fluent:arrow-clockwise-16-filled"></iconify-icon>
				{$messages.editor.resetPreviewTimer}
			</button>
		{/if}
	</div>

	{#if previewMode === 'display'}
		<div class="editor-preview-stage">
			{#key `${step?.id ?? 'empty-step'}:${previewResetKey}`}
				<GameStage embedded>
					{#if step}
						<StepScreen
							step={{ ...step, timer: { ...step.timer, remaining_seconds: countdown } }}
							buzzerActive
						/>
					{/if}
				</GameStage>
			{/key}
		</div>
	{:else}
		<div class="editor-preview-controller-frame">
			<PlayerInputPanel
				activeStep={step}
				baseInputDisabled={false}
				buzzerActive={true}
				canContinueHostlessInfoSlide={step?.input_kind === 'none'}
				disabledBuzzerPlayerIds={[]}
				displayPhase="question_active"
				drawingItems={[]}
				hasSubmitted={false}
				playerId="preview-player"
				submissionError={undefined}
				mode="preview"
				onContinueInfoSlide={noop}
				onSubmitAnswer={noop}
				onSubmitDrawingVote={noop}
			/>
		</div>
	{/if}
</div>

<style lang="postcss">
	.editor-preview-pane {
		display: grid;
		gap: 0.65rem;
		min-width: 0;
	}

	.editor-preview-toolbar {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 0.75rem;
		min-width: 0;
	}

	.editor-preview-toggle {
		display: inline-flex;
		margin-top: 0.4rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--party-muted-control);
		padding: 0.15rem;
	}

	.editor-preview-toggle button {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		border-radius: 999px;
		padding: 0.45rem 0.7rem;
		color: var(--party-subtle);
		font-size: 0.75rem;
		font-weight: 700;
		line-height: 1;
	}

	.editor-preview-toggle button.preview-mode-active {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}

	.editor-preview-stage,
	.editor-preview-controller-frame {
		overflow: hidden;
		border: 1px solid var(--party-border);
		background: var(--party-bg-a);
		color: var(--party-ink);
	}

	.editor-preview-stage {
		border-radius: 1rem;
		width: min(100%, calc(var(--editor-preview-height) * 16 / 9));
		margin-inline: auto;
		aspect-ratio: 16 / 9;
	}

	/* As tall as an ordinary phone, so answers get the room they have in a game. */
	.editor-preview-controller-frame {
		display: flex;
		width: min(100%, calc(var(--editor-preview-height) * 9 / 16));
		height: var(--editor-preview-height);
		min-height: var(--editor-preview-min-height);
		flex-direction: column;
		margin-inline: auto;
		border-radius: 2rem;
		overflow-y: auto;
		padding: 1rem;
	}
</style>
