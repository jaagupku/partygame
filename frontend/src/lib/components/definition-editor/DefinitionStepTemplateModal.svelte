<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import EditorDialog from './EditorDialog.svelte';
	import type { StepTemplateId } from './helpers';
	import TemplateGrid from './TemplateGrid.svelte';

	let {
		rounds,
		roundIndex,
		onRoundChange,
		onClose,
		onSelectTemplate
	}: {
		rounds: RoundDefinition[];
		roundIndex: number;
		onRoundChange: (roundIndex: number) => void;
		onClose: () => void;
		onSelectTemplate: (templateId: StepTemplateId) => void;
	} = $props();
</script>

<EditorDialog title={$messages.editor.newQuestion} width={560} onclose={onClose}>
	{#if rounds.length > 1}
		<label class="ed-field">
			<span class="ed-label">{$messages.editor.round}</span>
			<span class="ed-select">
				<select
					class="ed-input"
					value={roundIndex}
					onchange={(event) => onRoundChange(Number(event.currentTarget.value))}
				>
					{#each rounds as round, index (round)}
						<option value={index}>
							{index + 1}. {round.title || $messages.gameplay.roundNumber(index + 1)}
						</option>
					{/each}
				</select>
				<iconify-icon icon="fluent:chevron-down-16-filled"></iconify-icon>
			</span>
		</label>
	{/if}
	<TemplateGrid onselect={onSelectTemplate} />
</EditorDialog>
