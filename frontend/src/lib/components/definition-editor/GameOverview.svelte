<script lang="ts">
	import 'iconify-icon';
	import { SvelteSet } from 'svelte/reactivity';
	import { locale, messages } from '#lib/i18n.js';
	import AnswerTypeIcon from './AnswerTypeIcon.svelte';
	import EditorMenu from './EditorMenu.svelte';
	import StepThumbnail from './StepThumbnail.svelte';
	import { estimateMinutes, summarizeStep } from './overview';
	import { StepDrag } from './step-drag.svelte.js';
	import type { FlatStepItem } from './types';

	type Props = {
		rounds: RoundDefinition[];
		flatSteps: FlatStepItem[];
		selectedStepKey: string | null;
		onOpenStep: (stepKey: string) => void;
		onAddStep: (roundIndex: number, stepIndex?: number) => void;
		onRemoveStep: (stepKey: string) => void;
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
		onOpenStep,
		onAddStep,
		onRemoveStep,
		onAddRound,
		onEditRound,
		onMoveRound,
		onRemoveRound,
		onMoveStep
	}: Props = $props();

	const kinds = $derived($messages.editor.inputKinds);
	const rows = $derived(
		// `$messages` is what the summaries are written in.
		$messages && flatSteps.map((item) => ({ ...item, ...summarizeStep(item.step) }))
	);
	const rowsByRound = $derived(
		rounds.map((_, roundIndex) => rows.filter((row) => row.roundIndex === roundIndex))
	);
	const toFix = $derived(rows.filter((row) => row.problems.length > 0));
	const needingHost = $derived(rows.filter((row) => row.needsHost));
	const points = (list: { points: number }[]) =>
		list.reduce((total, row) => total + row.points, 0).toLocaleString($locale);
	const minutes = (list: FlatStepItem[]) => estimateMinutes(list.map((row) => row.step));

	const collapsed = new SvelteSet<string>();
	const drag = new StepDrag((stepKey, roundIndex, stepIndex) =>
		onMoveStep(stepKey, roundIndex, stepIndex)
	);
	const draggedRow = $derived(rows.find((row) => row.stepKey === drag.draggedKey));
	let list: HTMLElement;
	let visited: Record<'problems' | 'host', number> = { problems: 0, host: 0 };
	let shownKey = $state<string | null>(null);

	/** Repeated clicks go through all the questions the chip counts. */
	function showNext(kind: 'problems' | 'host') {
		const found = kind === 'problems' ? toFix : needingHost;
		const row = found[visited[kind] % found.length];
		visited[kind] += 1;
		showRow(row);
	}

	function showRow(row: FlatStepItem) {
		collapsed.delete(rounds[row.roundIndex].id);
		shownKey = row.stepKey;
		requestAnimationFrame(() => {
			const element = list.querySelector<HTMLElement>(`[data-step-key="${row.stepKey}"]`);
			element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			element?.querySelector('button')?.focus({ preventScroll: true });
		});
	}

	function toggleRound(id: string) {
		if (!collapsed.delete(id)) collapsed.add(id);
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

<section class="overview" aria-label={$messages.editor.overview}>
	<div class="summary">
		<p class="totals">
			<span><b>{rounds.length}</b> {$messages.editor.roundsWord(rounds.length)}</span>
			<span><b>{rows.length}</b> {$messages.editor.questionsWord(rows.length)}</span>
			<span><b>~{minutes(rows)}</b> {$messages.editor.minutes}</span>
			<span><b>{points(rows)}</b> {$messages.phone.pts}</span>
		</p>
		{#if toFix.length}
			<button class="chip problem" type="button" onclick={() => showNext('problems')}>
				<iconify-icon icon="fluent:warning-16-regular"></iconify-icon>
				{$messages.editor.toFix(toFix.length)}
			</button>
		{/if}
		{#if needingHost.length}
			<button class="chip" type="button" onclick={() => showNext('host')}>
				<iconify-icon icon="fluent:person-16-regular"></iconify-icon>
				{$messages.editor.needHost(needingHost.length)}
			</button>
		{/if}
		<div class="add">
			<button class="ed-btn" type="button" onclick={onAddRound}>
				<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.round}
			</button>
			<button class="ed-btn soft" type="button" onclick={() => onAddStep(rounds.length - 1)}>
				<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.common.question}
			</button>
		</div>
	</div>

	<div class="strip" aria-hidden="true">
		{#each rowsByRound as round, index (index)}
			{#if round.length}
				<div style:flex-grow={round.length}>
					{#each round as row (row.stepKey)}
						<button
							type="button"
							tabindex="-1"
							class={{ problem: row.problems.length > 0 }}
							title={`${row.globalIndex + 1}. ${row.step.title}`}
							onclick={() => showRow(row)}
						>
							<AnswerTypeIcon kind={row.step.player_input.kind} />
						</button>
					{/each}
				</div>
			{/if}
		{/each}
	</div>

	<div
		class="rounds"
		class:dragging={drag.draggedKey}
		bind:this={list}
		{@attach (node: HTMLElement) => {
			drag.scroller = node;
		}}
	>
		{#each rounds as round, roundIndex (round)}
			{@const label = round.title || $messages.gameplay.roundNumber(roundIndex + 1)}
			{@const roundRows = rowsByRound[roundIndex]}
			{@const open = !collapsed.has(round.id)}
			<section aria-label={label}>
				<header>
					<button
						class="toggle"
						type="button"
						aria-expanded={open}
						aria-label={open ? $messages.editor.collapse(label) : $messages.editor.expand(label)}
						onclick={() => toggleRound(round.id)}
					>
						<iconify-icon
							icon={open ? 'fluent:chevron-down-16-filled' : 'fluent:chevron-right-16-filled'}
						></iconify-icon>
					</button>
					<div class="round-name">
						<h2>{roundIndex + 1}. {label}</h2>
						<p>
							<span class="wide">
								{roundRows.length}
								{$messages.editor.questionsWord(roundRows.length)} ·
							</span>
							{minutes(roundRows)}
							{$messages.editor.minutes} · {points(roundRows)}
							{$messages.phone.pts}
						</p>
					</div>
					<span class="col type">{$messages.editor.answer}</span>
					<span class="col correct">{$messages.common.correctAnswer}</span>
					<span class="col points">{$messages.editor.points}</span>
					<span class="col time">{$messages.editor.time}</span>
					<div class="round-actions wide">
						<button
							class="ed-btn ghost small icon"
							type="button"
							title={$messages.editor.moveRoundUp(label)}
							aria-label={$messages.editor.moveRoundUp(label)}
							disabled={roundIndex === 0}
							onclick={() => onMoveRound(roundIndex, -1)}
						>
							<iconify-icon icon="fluent:arrow-up-16-regular"></iconify-icon>
						</button>
						<button
							class="ed-btn ghost small icon"
							type="button"
							title={$messages.editor.moveRoundDown(label)}
							aria-label={$messages.editor.moveRoundDown(label)}
							disabled={roundIndex === rounds.length - 1}
							onclick={() => onMoveRound(roundIndex, 1)}
						>
							<iconify-icon icon="fluent:arrow-down-16-regular"></iconify-icon>
						</button>
						<button
							class="ed-btn ghost small icon"
							type="button"
							title={$messages.editor.editRound(label)}
							aria-label={$messages.editor.editRound(label)}
							onclick={() => onEditRound(roundIndex)}
						>
							<iconify-icon icon="fluent:edit-16-regular"></iconify-icon>
						</button>
						<button
							class="ed-btn ghost small icon"
							type="button"
							title={$messages.editor.deleteRound(label)}
							aria-label={$messages.editor.deleteRound(label)}
							onclick={() => onRemoveRound(roundIndex)}
						>
							<iconify-icon icon="fluent:delete-16-regular"></iconify-icon>
						</button>
					</div>
					<div class="round-actions narrow">
						<button
							class="ed-btn ghost small icon"
							type="button"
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
					</div>
				</header>

				{#if open || drag.draggedKey}
					{#each roundRows as row, stepIndex (row.stepKey)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div
							class={[
								'row',
								{
									dragged: drag.draggedKey === row.stepKey,
									current: (shownKey ?? selectedStepKey) === row.stepKey,
									'drop-before': drag.isTarget(roundIndex, stepIndex),
									'drop-after':
										stepIndex === roundRows.length - 1 && drag.isTarget(roundIndex, stepIndex + 1)
								}
							]}
							data-step-card
							data-step-key={row.stepKey}
							data-round-index={roundIndex}
							data-step-index={stepIndex}
							onpointerdown={(event) => drag.start(event, row.stepKey)}
						>
							<span class="grip" data-drag-handle title={$messages.editor.drag}>
								<iconify-icon icon="fluent:re-order-dots-vertical-16-filled"></iconify-icon>
							</span>
							<span class="number">{row.globalIndex + 1}</span>
							<span class="media"><StepThumbnail media={row.step.media} /></span>
							<div class="title">
								<button
									type="button"
									onclick={(event) => {
										if (drag.isClick(event)) onOpenStep(row.stepKey);
									}}
								>
									{row.step.title || $messages.editor.untitledStep}
								</button>
								{#if row.needsHost}
									<iconify-icon
										class="host"
										icon="fluent:person-16-regular"
										role="img"
										aria-label={row.needsHost}
										title={row.needsHost}
									></iconify-icon>
								{/if}
								<p class={['narrow', { problem: row.problems.length }]}>
									{row.problems.length
										? row.problems.join(', ')
										: [
												row.answer || kinds[row.step.player_input.kind].label,
												row.points
													? `${row.partialPoints ? $messages.editor.upTo(row.points.toLocaleString($locale)) : row.points.toLocaleString($locale)} ${$messages.phone.pts}`
													: '',
												row.seconds ? `${row.seconds} ${$messages.editor.seconds}` : ''
											]
												.filter(Boolean)
												.join(' · ')}
								</p>
							</div>
							<span class="type">
								<AnswerTypeIcon kind={row.step.player_input.kind} />
								<span>{kinds[row.step.player_input.kind].label}</span>
							</span>
							<span class={['correct', { problem: row.problems.length }]}>
								{#if row.problems.length}{row.problems.join(', ')}
								{:else}{row.answer} <small>{row.extra}</small>{/if}
							</span>
							<span class="points">
								{#if row.points}
									{row.partialPoints
										? $messages.editor.upTo(row.points.toLocaleString($locale))
										: row.points.toLocaleString($locale)}
								{/if}
							</span>
							<span class="time">
								{row.seconds ? `${row.seconds} ${$messages.editor.seconds}` : '–'}
							</span>
							<div class="row-actions">
								<button
									class="ed-btn ghost small icon"
									type="button"
									title={$messages.editor.addAfter}
									aria-label={$messages.editor.addAfterQuestion(row.globalIndex + 1)}
									onclick={() => onAddStep(roundIndex, stepIndex + 1)}
								>
									<iconify-icon icon="fluent:add-16-filled"></iconify-icon>
								</button>
								<button
									class="ed-btn ghost small icon"
									type="button"
									title={$messages.editor.deleteQuestion}
									aria-label={$messages.editor.deleteQuestionNumber(row.globalIndex + 1)}
									onclick={() => onRemoveStep(row.stepKey)}
								>
									<iconify-icon icon="fluent:delete-16-regular"></iconify-icon>
								</button>
							</div>
						</div>
					{:else}
						<button
							class={['empty', { target: drag.isTarget(roundIndex, 0) }]}
							type="button"
							data-empty-round-target
							data-round-index={roundIndex}
							onclick={() => onAddStep(roundIndex)}
						>
							<iconify-icon icon="fluent:add-16-filled"></iconify-icon>
							{$messages.common.question}
						</button>
					{/each}
				{/if}
			</section>
		{/each}
	</div>

	{#if draggedRow}
		<div
			class="ghost-row"
			aria-hidden="true"
			style:left={`${drag.pointer.x + 12}px`}
			style:top={`${drag.pointer.y - 17}px`}
		>
			<span class="number">{draggedRow.globalIndex + 1}</span>
			<AnswerTypeIcon kind={draggedRow.step.player_input.kind} />
			<b>{draggedRow.step.title || $messages.editor.untitledStep}</b>
		</div>
	{/if}
</section>

<style>
	.overview {
		--columns: 26px 24px 60px minmax(0, 1.45fr) 160px minmax(0, 1fr) 92px 62px 116px;
		display: flex;
		width: 100%;
		min-height: 0;
		max-width: 1760px;
		flex: 1;
		flex-direction: column;
		margin-inline: auto;
	}
	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		padding: 10px 24px;
	}
	.totals {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 12px;
	}
	b {
		font-weight: 700;
	}
	.chip {
		display: flex;
		height: 28px;
		align-items: center;
		gap: 6px;
		border: 1px solid currentColor;
		border-radius: 999px;
		color: var(--party-caution-ink);
		font-size: 13px;
		font-weight: 600;
		padding: 0 11px;
	}
	.chip:hover {
		background: var(--ed-control);
	}
	.problem {
		color: var(--party-danger);
	}
	.add {
		display: flex;
		gap: 12px;
		margin-left: auto;
	}

	.strip {
		display: flex;
		flex-shrink: 0;
		gap: 14px;
		padding: 0 24px 12px;
	}
	.strip div {
		display: flex;
		min-width: 0;
		flex-basis: 0;
		gap: 3px;
	}
	.strip button {
		display: grid;
		height: 28px;
		min-width: 0;
		flex: 1;
		overflow: hidden;
		border: 1px solid transparent;
		border-radius: 6px;
		background: var(--party-surface-strong);
		place-items: center;
	}
	.strip button:hover {
		background: var(--ed-control);
	}
	.strip .problem {
		border-color: var(--party-danger);
	}

	.rounds {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		padding: 0 24px 24px;
	}
	.rounds > section {
		margin-bottom: 14px;
	}
	header,
	.row {
		display: grid;
		align-items: center;
		border-bottom: 1px solid var(--ed-line);
		grid-template-columns: var(--columns);
	}
	header {
		position: sticky;
		top: 0;
		z-index: 3;
		min-height: 40px;
		background: var(--party-surface-strong);
	}
	.toggle {
		display: grid;
		height: 40px;
		grid-column: 1 / 3;
		place-items: center;
	}
	.round-name {
		display: flex;
		min-width: 0;
		align-items: baseline;
		gap: 12px;
		grid-column: 3 / 5;
		padding-left: 4px;
	}
	h2 {
		min-width: 0;
		overflow: hidden;
		font-size: 15px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.round-name p,
	.col {
		color: var(--party-subtle);
		font-size: 12px;
		font-weight: 500;
		white-space: nowrap;
	}
	.round-actions,
	.row-actions {
		display: flex;
		justify-content: flex-end;
		padding-right: 8px;
	}
	.round-actions .ed-btn {
		color: var(--party-subtle);
	}

	.row {
		position: relative;
		height: 34px;
		cursor: pointer;
	}
	.row:hover,
	.row:focus-within,
	.row.current {
		background: var(--ed-row);
	}
	.grip {
		display: grid;
		height: 100%;
		color: var(--party-subtle);
		cursor: grab;
		opacity: 0.6;
		place-items: center;
		touch-action: none;
	}
	.number {
		color: var(--party-subtle);
		font-size: 12.5px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.media {
		display: flex;
		padding-left: 4px;
	}
	.title {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 8px;
		padding: 0 12px 0 9px;
	}
	.title button {
		min-width: 0;
		overflow: hidden;
		font-size: 14px;
		font-weight: 600;
		text-align: left;
		text-overflow: ellipsis;
		user-select: none;
		white-space: nowrap;
	}
	/* The whole row opens the question. */
	.title button::after {
		position: absolute;
		inset: 0;
		content: '';
	}
	.title button:focus-visible {
		outline: none;
	}
	.title button:focus-visible::after {
		outline: 2px solid var(--party-primary-ink);
		outline-offset: -2px;
	}
	.host {
		z-index: 1;
		color: var(--party-caution-ink);
	}
	.row .type,
	.row .correct {
		min-width: 0;
		overflow: hidden;
		padding-right: 12px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row .type {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.correct.problem {
		font-weight: 600;
	}
	small {
		color: var(--party-subtle);
		font-size: inherit;
	}
	.points,
	.time {
		padding-right: 8px;
		text-align: right;
		white-space: nowrap;
	}
	.row .points {
		font-weight: 600;
	}
	.row-actions {
		z-index: 1;
		opacity: 0;
	}
	.row:hover .row-actions,
	.row:focus-within .row-actions {
		opacity: 1;
	}
	.grip,
	.row-actions {
		z-index: 1;
	}

	.empty {
		display: flex;
		width: 100%;
		height: 40px;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 1px dashed var(--ed-edge);
		border-radius: 0 0 9px 9px;
		color: var(--party-subtle);
		font-weight: 600;
	}
	.empty:hover {
		color: var(--party-ink);
	}
	.empty.target {
		border-color: var(--party-primary-ink);
		color: var(--party-primary-ink);
	}

	.dragging {
		cursor: grabbing;
		user-select: none;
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
		max-width: 420px;
		height: 34px;
		align-items: center;
		gap: 10px;
		overflow: hidden;
		border: 1px solid var(--party-primary-ink);
		border-radius: 9px;
		background: var(--party-surface-strong);
		box-shadow: 0 12px 30px var(--party-shadow);
		font-size: 14px;
		padding: 0 14px 0 12px;
		pointer-events: none;
		white-space: nowrap;
	}
	.narrow {
		display: none;
	}

	@media (max-width: 1279px) {
		.overview {
			--columns: 24px 24px 56px minmax(0, 1.45fr) 142px minmax(0, 1fr) 84px 52px 112px;
		}
		.summary,
		.strip,
		.rounds {
			padding-inline: 16px;
		}
	}

	/* A phone shows the same rows as a list of two lines each. */
	@media (max-width: 767px) {
		.overview {
			--columns: 30px 26px minmax(0, 1fr) auto 40px;
		}
		.summary {
			gap: 8px 10px;
			padding: 10px 14px;
		}
		.totals {
			width: 100%;
		}
		.strip,
		.col,
		.wide,
		.row .correct,
		.row .points,
		.row .time,
		.row-actions {
			display: none;
		}
		.rounds {
			padding: 0 0 76px;
		}
		.rounds > section {
			margin-bottom: 0;
		}
		header {
			min-height: 44px;
			grid-template-columns: 40px minmax(0, 1fr) auto;
		}
		.toggle {
			grid-column: 1;
		}
		.round-name {
			gap: 10px;
			grid-column: 2;
			padding: 0;
		}
		.round-actions.narrow {
			display: flex;
		}
		.row {
			height: 54px;
		}
		.row .number {
			order: 0;
			text-align: center;
		}
		.row .type {
			order: 1;
			overflow: visible;
			padding: 0;
		}
		.row .type span {
			display: none;
		}
		.row .title {
			display: grid;
			align-items: center;
			gap: 0 6px;
			grid-template-columns: minmax(0, auto) 1fr;
			order: 2;
			padding: 0 10px 0 4px;
		}
		.row .media {
			order: 3;
		}
		.row .grip {
			order: 4;
		}
		.title p.narrow {
			display: block;
			overflow: hidden;
			color: var(--party-subtle);
			font-size: 13px;
			grid-column: 1 / 3;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.title p.problem {
			color: var(--party-danger);
		}
		.add {
			position: fixed;
			right: 0;
			bottom: 0;
			left: 0;
			z-index: 4;
			border-top: 1px solid var(--ed-line);
			background: var(--party-surface-strong);
			padding: 10px 14px max(10px, env(safe-area-inset-bottom));
		}
		.add .ed-btn {
			height: 44px;
			flex: 1;
		}
	}
</style>
