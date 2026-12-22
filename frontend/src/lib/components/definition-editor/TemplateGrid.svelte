<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import AnswerTypeIcon from './AnswerTypeIcon.svelte';
	import { getStepTemplates, type StepTemplateId } from './helpers';

	let { onselect }: { onselect: (templateId: StepTemplateId) => void } = $props();

	const templates = $derived($messages && getStepTemplates());
</script>

<div class="templates">
	{#each templates as template (template.id)}
		<button type="button" onclick={() => onselect(template.id)}>
			<AnswerTypeIcon kind={template.id === 'blank' ? 'none' : template.inputKind} size={22} />
			<span><b>{template.label}</b>{template.description}</span>
		</button>
	{/each}
</div>

<style>
	.templates {
		display: grid;
		gap: 8px;
		grid-template-columns: 1fr 1fr;
	}
	button {
		display: flex;
		min-height: 54px;
		align-items: center;
		gap: 14px;
		border: 1px solid var(--ed-edge);
		border-radius: 10px;
		background: var(--ed-field);
		padding: 8px 14px;
		text-align: left;
	}
	button:hover {
		border-color: var(--party-primary-ink);
	}
	span {
		color: var(--party-subtle);
		font-size: 13px;
	}
	b {
		display: block;
		color: var(--party-ink);
		font-size: 14px;
		font-weight: 600;
	}
</style>
