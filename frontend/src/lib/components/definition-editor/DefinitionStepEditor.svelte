<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import AnswerSection from './AnswerSection.svelte';
	import EditorMenu from './EditorMenu.svelte';
	import FormSection from './FormSection.svelte';
	import { canEnlargeBody } from './helpers';
	import MarkdownBodyEditor from './MarkdownBodyEditor.svelte';
	import MediaEditor from './MediaEditor.svelte';
	import ScoringSection from './ScoringSection.svelte';
	import SettingsSection from './SettingsSection.svelte';
	import Switch from './Switch.svelte';
	import type { FlatStepItem } from './types';

	type Props = {
		item: FlatStepItem;
		roundLabel: string;
		roundLength: number;
		hasPrevious: boolean;
		hasNext: boolean;
		showAdvancedFields: boolean;
		uploading: boolean;
		/** The preview has no room beside the form and opens on its own. */
		previewButton: boolean;
		/** A new question: its placeholder title gets replaced by the first thing typed. */
		selectTitle: boolean;
		onPrevious: () => void;
		onNext: () => void;
		onAdvancedChange: (show: boolean) => void;
		onPreview: () => void;
		onAddAfter: () => void;
		onRemove: () => void;
		onUploadMedia: (file: File, step: StepDefinition) => void;
		onTitleSelected: () => void;
	};

	let {
		item,
		roundLabel,
		roundLength,
		hasPrevious,
		hasNext,
		showAdvancedFields,
		uploading,
		previewButton,
		selectTitle,
		onPrevious,
		onNext,
		onAdvancedChange,
		onPreview,
		onAddAfter,
		onRemove,
		onUploadMedia,
		onTitleSelected
	}: Props = $props();

	const step = $derived(item.step);
	const sections = $derived([
		{ id: 'question', label: $messages.common.question },
		{ id: 'media', label: $messages.editor.media },
		{ id: 'answer', label: $messages.editor.answer },
		{ id: 'scoring', label: $messages.editor.scoring },
		{ id: 'timer', label: $messages.editor.timer },
		{ id: 'host', label: $messages.common.host }
	]);
	let currentSection = $state('question');
	let form = $state<HTMLElement>();

	/** A jump near the end cannot bring its section to the top, so its tab stays picked meanwhile. */
	let jumpingUntil = 0;

	function trackSection() {
		if (!form || performance.now() < jumpingUntil) return;
		const top = form.getBoundingClientRect().top + 60;
		const atEnd = form.scrollTop > 0 && form.scrollTop + form.clientHeight >= form.scrollHeight - 2;
		const passed = [...form.querySelectorAll('[data-form-section]')].filter(
			(section) => section.getBoundingClientRect().top <= top
		);
		currentSection = atEnd ? 'host' : (passed.at(-1)?.id ?? 'question');
	}

	function goToSection(id: string) {
		form?.querySelector(`#${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
		currentSection = id;
		jumpingUntil = performance.now() + 1000;
	}

	function titleField(node: HTMLTextAreaElement) {
		if (!selectTitle) return;
		node.focus();
		node.select();
		onTitleSelected();
	}
</script>

<section class="editor" aria-label={step.title || $messages.editor.untitledStep}>
	<header>
		<button
			class="ed-btn ghost icon"
			type="button"
			disabled={!hasPrevious}
			aria-label={$messages.editor.previousQuestion}
			title={$messages.editor.previousQuestion}
			onclick={onPrevious}
		>
			<iconify-icon icon="fluent:chevron-left-16-filled"></iconify-icon>
		</button>
		<p>{roundLabel} · {item.stepIndex + 1} / {roundLength}</p>
		<button
			class="ed-btn ghost icon"
			type="button"
			disabled={!hasNext}
			aria-label={$messages.editor.nextQuestion}
			title={$messages.editor.nextQuestion}
			onclick={onNext}
		>
			<iconify-icon icon="fluent:chevron-right-16-filled"></iconify-icon>
		</button>
		<div class="actions">
			<div class="wide">
				<Switch
					label={$messages.editor.advanced}
					checked={showAdvancedFields}
					onchange={onAdvancedChange}
				/>
			</div>
			{#if previewButton}
				<button
					class="ed-btn collapsing"
					type="button"
					aria-label={$messages.common.preview}
					onclick={onPreview}
				>
					<iconify-icon icon="fluent:eye-16-regular"></iconify-icon>
					<span>{$messages.common.preview}</span>
				</button>
			{/if}
			<button
				class="ed-btn collapsing"
				type="button"
				aria-label={$messages.editor.addAfter}
				title={$messages.editor.addAfter}
				onclick={onAddAfter}
			>
				<iconify-icon icon="fluent:add-16-filled"></iconify-icon>
				<span>{$messages.editor.addAfter}</span>
			</button>
			<button
				class="ed-btn ghost icon wide"
				type="button"
				aria-label={$messages.editor.deleteQuestion}
				title={$messages.editor.deleteQuestion}
				onclick={onRemove}
			>
				<iconify-icon icon="fluent:delete-16-regular"></iconify-icon>
			</button>
			<div class="narrow">
				<EditorMenu
					label={$messages.editor.more}
					items={[
						{
							label: showAdvancedFields
								? $messages.editor.hideAdvanced
								: $messages.editor.showAdvanced,
							icon: 'fluent:options-16-filled',
							onclick: () => onAdvancedChange(!showAdvancedFields)
						},
						null,
						{
							label: $messages.editor.deleteQuestion,
							icon: 'fluent:delete-16-regular',
							danger: true,
							onclick: onRemove
						}
					]}
				/>
			</div>
		</div>
	</header>

	<nav aria-label={$messages.editor.sections}>
		{#each sections as section (section.id)}
			<button
				type="button"
				aria-current={currentSection === section.id ? 'true' : undefined}
				onclick={() => goToSection(section.id)}
			>
				{section.label}
			</button>
		{/each}
	</nav>

	{#key item.stepKey}
		<div class="form" bind:this={form} onscroll={trackSection}>
			<FormSection id="question" label={$messages.common.question}>
				<textarea
					{@attach titleField}
					bind:value={step.title}
					class={['ed-input title', { wrong: !step.title.trim() }]}
					rows="1"
					aria-label={$messages.common.question}
					placeholder={$messages.common.question}
					onkeydown={(event) => {
						if (event.key === 'Enter') event.preventDefault();
					}}></textarea>
				<MarkdownBodyEditor {step} />
				{#if canEnlargeBody(step)}
					<Switch
						label={$messages.editor.bodyLarge}
						checked={step.body_large ?? false}
						onchange={(on) => (step.body_large = on)}
					/>
				{/if}
				{#if showAdvancedFields}
					<label class="ed-field">
						<span class="ed-label">{$messages.editor.questionId}</span>
						<input class="ed-input" bind:value={step.id} />
					</label>
				{/if}
			</FormSection>
			<FormSection id="media" label={$messages.editor.media}>
				<MediaEditor {step} {uploading} {onUploadMedia} {showAdvancedFields} />
			</FormSection>
			<AnswerSection {step} />
			<ScoringSection {step} />
			<SettingsSection {step} />
		</div>
	{/key}
</section>

<style>
	.editor {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
	}
	header {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 8px 12px 4px 10px;
	}
	p {
		overflow: hidden;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-left: auto;
	}
	nav {
		display: flex;
		flex-shrink: 0;
		border-bottom: 1px solid var(--ed-line);
		overflow-x: auto;
		padding: 0 14px;
		scrollbar-width: none;
	}
	nav button {
		border-bottom: 2px solid transparent;
		color: var(--party-subtle);
		font-size: 13px;
		font-weight: 600;
		margin-bottom: -1px;
		padding: 8px 10px;
	}
	nav button:hover,
	nav button[aria-current] {
		color: var(--party-ink);
	}
	nav button[aria-current] {
		border-color: var(--party-primary-ink);
	}
	.form {
		position: relative;
		width: 100%;
		min-height: 0;
		max-width: 980px;
		flex: 1;
		overflow-y: auto;
		padding: 0 20px 24px;
	}
	.title {
		field-sizing: content;
		font-size: 15px;
		font-weight: 600;
	}
	.narrow {
		display: none;
	}
	@media (max-width: 767px) {
		header {
			border-bottom: 1px solid var(--ed-line);
			padding: 8px;
		}
		header p {
			min-width: 0;
			flex: 1;
			text-align: center;
		}
		.wide,
		nav,
		.collapsing span {
			display: none;
		}
		.narrow {
			display: block;
		}
		.collapsing {
			width: 40px;
			padding: 0;
		}
		.actions {
			gap: 6px;
		}
		.form {
			padding: 0 14px 24px;
		}
	}
</style>
