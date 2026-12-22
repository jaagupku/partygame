<script lang="ts">
	import 'iconify-icon';
	import { tick } from 'svelte';
	import { messages } from '#lib/i18n.js';
	import AnswerTypeIcon from './AnswerTypeIcon.svelte';
	import EditorMenu from './EditorMenu.svelte';
	import { getStepHealthIssues } from './helpers';
	import { StepDrag } from './step-drag.svelte.js';
	import type { FlatStepItem } from './types';

	type Props = {
		rounds: RoundDefinition[];
		flatSteps: FlatStepItem[];
		selectedStepKey: string | null;
		onSelectStep: (stepKey: string) => void;
		onAddStep: (roundIndex: number) => void;
		onAddStepAfterSelected: () => void;
		onAddRound: () => void;
		onEditRound: (roundIndex: number) => void;
		onMoveRound: (roundIndex: number, direction: -1 | 1) => void;
		onRemoveRound: (roundIndex: number) => void;
		onMoveStep: (stepKey: string, roundIndex: number, stepIndex: number) => void;
	};

	let {
		rounds,
		flatSteps,
		selectedStepKey,
		onSelectStep,
		onAddStep,
		onAddStepAfterSelected,
		onAddRound,
		onEditRound,
		onMoveRound,
		onRemoveRound,
		onMoveStep
	}: Props = $props();

	const MEDIA_ICONS = {
		image: 'fluent:image-16-regular',
		audio: 'fluent:speaker-2-16-regular',
		video: 'fluent:video-16-regular'
	};

	const drag = new StepDrag((stepKey, roundIndex, stepIndex) =>
		onMoveStep(stepKey, roundIndex, stepIndex)
	);
	const draggedItem = $derived(flatSteps.find((item) => item.stepKey === drag.draggedKey));

	function problemsOf(step: StepDefinition) {
		return getStepHealthIssues(step)
			.filter((issue) => issue.id !== 'needs-host')
			.map((issue) => issue.label)
			.join(', ');
	}

	/** Moving to another question, e.g. with the keyboard, keeps it in view. */
	function keepSelectedVisible(scroller: HTMLElement) {
		const stepKey = selectedStepKey;
		if (!stepKey || drag.active) return;
		void tick().then(() =>
			scroller
				.querySelector(`[data-step-key="${stepKey}"]`)
				?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
		);
	}
</script>

<svelte:window
	onpointermove={drag.move}
	onpointerup={drag.end}
	onpointercancel={drag.cancel}
	onblur={drag.cancel}
	onkeydown={(event) => {
		if (event.key === 'Escape') drag.cancel();
	}}
/>

<nav aria-label={$messages.editor.questions}>
	<div
		class="list"
		class:dragging={drag.draggedKey}
		data-step-list
		{@attach (node: HTMLElement) => {
			drag.scroller = node;
		}}
		{@attach keepSelectedVisible}
	>
		{#each rounds as round, roundIndex (round)}
			{@const label = round.title || $messages.gameplay.roundNumber(roundIndex + 1)}
			<header>
				<h2>{roundIndex + 1}. {label}</h2>
				<button
					class="ed-btn ghost small icon"
					type="button"
					title={$messages.editor.addQuestionTo(label)}
					aria-label={$messages.editor.addQuestionTo(label)}
					onclick={() => onAddStep(roundIndex)}
				>
					<iconify-icon icon="fluent:add-16-filled"></iconify-icon>
				</button>
				<EditorMenu
					small
					label={$messages.editor.roundMenu(label)}
					items={[
						{
							label: $messages.editor.moveUp,
							icon: 'fluent:arrow-up-16-regular',
							disabled: roundIndex === 0,
							onclick: () => onMoveRound(roundIndex, -1)
						},
						{
							label: $messages.editor.moveDown,
							icon: 'fluent:arrow-down-16-regular',
							disabled: roundIndex === rounds.length - 1,
							onclick: () => onMoveRound(roundIndex, 1)
						},
						{
							label: $messages.common.edit,
							icon: 'fluent:edit-16-regular',
							onclick: () => onEditRound(roundIndex)
						},
						null,
						{
							label: $messages.editor.deleteRoundConfirm,
							icon: 'fluent:delete-16-regular',
							danger: true,
							onclick: () => onRemoveRound(roundIndex)
						}
					]}
				/>
			</header>
			{#each flatSteps.filter((item) => item.roundIndex === roundIndex) as item (item.stepKey)}
				{@const problems = problemsOf(item.step)}
				<button
					type="button"
					class={[
						'step',
						{
							dragged: drag.draggedKey === item.stepKey,
							'drop-before': drag.isTarget(roundIndex, item.stepIndex),
							'drop-after':
								item.stepIndex === round.steps.length - 1 &&
								drag.isTarget(roundIndex, item.stepIndex + 1)
						}
					]}
					aria-current={selectedStepKey === item.stepKey ? 'true' : undefined}
					data-step-card
					data-step-key={item.stepKey}
					data-round-index={roundIndex}
					data-step-index={item.stepIndex}
					onpointerdown={(event) => drag.start(event, item.stepKey)}
					onclick={(event) => {
						if (drag.isClick(event)) onSelectStep(item.stepKey);
					}}
				>
					<span class="number">{item.globalIndex + 1}</span>
					<AnswerTypeIcon kind={item.step.player_input.kind} size={15} />
					<span class="title">{item.step.title || $messages.editor.untitledStep}</span>
					{#if problems}
						<iconify-icon
							class="problem"
							icon="fluent:warning-16-regular"
							role="img"
							aria-label={problems}
							title={problems}
						></iconify-icon>
					{:else if item.step.media}
						<iconify-icon class="media" icon={MEDIA_ICONS[item.step.media.type_]} aria-hidden="true"
						></iconify-icon>
					{/if}
				</button>
			{:else}
				<button
					type="button"
					class={['empty', { target: drag.isTarget(roundIndex, 0) }]}
					data-empty-round-target
					data-round-index={roundIndex}
					onclick={() => onAddStep(roundIndex)}
				>
					<iconify-icon icon="fluent:add-16-filled"></iconify-icon>
					{$messages.common.question}
				</button>
			{/each}
		{/each}
	</div>
	<footer>
		<button class="ed-btn soft" type="button" onclick={onAddStepAfterSelected}>
			<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.common.question}
		</button>
		<button class="ed-btn" type="button" onclick={onAddRound}>
			<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.round}
		</button>
	</footer>

	{#if draggedItem}
		<div
			class="ghost-row"
			aria-hidden="true"
			style:left={`${drag.pointer.x + 10}px`}
			style:top={`${drag.pointer.y - 14}px`}
		>
			<span class="number">{draggedItem.globalIndex + 1}</span>
			<AnswerTypeIcon kind={draggedItem.step.player_input.kind} size={15} />
			<span class="title">{draggedItem.step.title || $messages.editor.untitledStep}</span>
		</div>
	{/if}
</nav>

<style>
	nav {
		display: flex;
		min-height: 0;
		flex-direction: column;
		border-right: 1px solid var(--ed-line);
	}
	.list {
		min-height: 0;
		flex: 1;
		overflow-x: hidden;
		overflow-y: auto;
		padding: 0 8px 12px;
	}
	header {
		position: sticky;
		top: 0;
		z-index: 3;
		display: flex;
		height: 34px;
		align-items: center;
		background: var(--party-bg-a);
		padding-left: 10px;
	}
	h2 {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.step {
		position: relative;
		display: flex;
		width: 100%;
		height: 26px;
		align-items: center;
		gap: 7px;
		border-radius: 6px;
		padding: 0 10px 0 4px;
		text-align: left;
		user-select: none;
	}
	.step:hover {
		background: var(--ed-row);
	}
	.step[aria-current] {
		background: var(--ed-control);
		box-shadow: inset 3px 0 0 var(--party-primary-ink);
		font-weight: 700;
	}
	.number {
		width: 24px;
		flex-shrink: 0;
		color: var(--party-subtle);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	.title {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 13px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.media {
		color: var(--party-subtle);
		font-size: 14px;
	}
	.problem {
		color: var(--party-danger);
		font-size: 15px;
	}
	.empty {
		display: flex;
		width: 100%;
		height: 30px;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 1px dashed var(--ed-edge);
		border-radius: 8px;
		color: var(--party-subtle);
		font-size: 12px;
		font-weight: 600;
	}
	.empty.target {
		border-color: var(--party-primary-ink);
		color: var(--party-primary-ink);
	}
	footer {
		display: grid;
		gap: 8px;
		border-top: 1px solid var(--ed-line);
		grid-template-columns: 1fr 1fr;
		padding: 10px 12px;
	}
	.dragging {
		cursor: grabbing;
	}
	.dragged {
		opacity: 0.35;
	}
	.drop-before::before,
	.drop-after::after {
		position: absolute;
		right: 0;
		left: 0;
		z-index: 2;
		height: 3px;
		border-radius: 999px;
		background: var(--party-primary-ink);
		content: '';
		pointer-events: none;
	}
	.drop-before::before {
		top: -2px;
	}
	.drop-after::after {
		bottom: -2px;
	}
	.ghost-row {
		position: fixed;
		z-index: 40;
		display: flex;
		width: 240px;
		height: 28px;
		align-items: center;
		gap: 7px;
		border: 1px solid var(--party-primary-ink);
		border-radius: 8px;
		background: var(--party-surface-strong);
		box-shadow: 0 12px 30px var(--party-shadow);
		padding-right: 10px;
		pointer-events: none;
	}
</style>
