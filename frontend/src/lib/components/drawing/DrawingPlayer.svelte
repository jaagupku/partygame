<script lang="ts">
	import { onMount } from 'svelte';
	import DrawingInput from '#lib/components/DrawingInput.svelte';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import AnswerCard from '#lib/components/phone/AnswerCard.svelte';
	import PhoneMessage from '#lib/components/phone/PhoneMessage.svelte';
	import { drawingText } from './helpers';
	import { drawingSegment, isIntroPhase } from './reveal';
	import { locale, messages } from '#lib/i18n.js';
	import { getDrawingLimitUsage } from '#lib/drawing-limits.js';
	let {
		view,
		ack,
		runId,
		playerId,
		organizer,
		connected,
		send
	}: {
		view: DrawingGameView;
		ack?: DrawingAck;
		runId: string;
		playerId: string;
		organizer: boolean;
		connected: boolean;
		send: (command: Record<string, unknown>) => void;
	} = $props();
	type DraftValue = { topic: string; criterion: string } | MashupBallot | DrawingSubmission | null;
	type Draft = { value: DraftValue; revision: number; dirty: boolean; inFlightValue?: DraftValue };
	type Pending = {
		id: string;
		key: string | null;
		value?: DraftValue;
		payload: Record<string, unknown>;
		sent: number;
	};
	let drafts = $state<Record<string, Draft>>({});
	let phaseKey = $state('');
	let selected = $state(0);
	let canvasVersion = $state(0);
	let pending = $state<Pending | null>(null);
	let readyRequested = $state(false);
	let error = $state('');
	let seenAck = '';
	let confirmAdvance = $state(false);
	let editing = $state(false);
	let now = $state(Date.now() / 1000);
	const controlsId = $props.id();
	const cannotVote = $derived(
		view.phase === 'voting' && !!view.matchup?.drawings.some((art) => art.own)
	);
	const ready = $derived(view.ready_ids.includes(playerId));
	const disabled = $derived(view.paused || ready);
	const secondsLeft = $derived(
		view.paused ? (view.remaining_seconds ?? 0) : (view.deadline ?? now) - now
	);
	/** The clock has moved past this drawing: time to start the next one. */
	const moveOn = $derived(
		!view.paused && (drawingSegment(view, Math.ceil(secondsLeft))?.index ?? 0) > selected
	);
	const last = $derived(selected >= view.assignments.length - 1);
	const ownArt = $derived(
		view.phase === 'results' ? view.matchup?.drawings.find((art) => art.own) : undefined
	);
	const active = $derived(view.assignments[selected]);
	const dirty = $derived(Object.values(drafts).some((d) => d.dirty));
	const prompt = $derived(
		(drafts.prompt?.value as { topic: string; criterion: string } | undefined) ?? {
			topic: '',
			criterion: ''
		}
	);
	const ballot = $derived(
		(drafts.ballot?.value as MashupBallot | undefined) ?? {
			drawing_id: null,
			topic: false,
			criterion: false
		}
	);
	const canFinish = $derived(
		view.phase === 'writing'
			? !!prompt.topic.trim() && !!prompt.criterion.trim()
			: view.phase === 'drawing'
				? view.assignments.every((a) => drafts[a.id]?.value)
				: true
	);

	function serverDrafts(current: DrawingGameView): Record<string, Draft> {
		if (current.phase === 'writing')
			return {
				prompt: {
					value: { topic: current.prompt?.topic ?? '', criterion: current.prompt?.criterion ?? '' },
					revision: current.prompt?.revision ?? 0,
					dirty: false
				}
			};
		if (current.phase === 'drawing')
			return Object.fromEntries(
				current.assignments.map((a) => [
					a.id,
					{ value: a.value, revision: a.revision, dirty: false }
				])
			);
		if (current.phase === 'voting')
			return {
				ballot: {
					value: current.ballot ?? { drawing_id: null, topic: false, criterion: false },
					revision: 0,
					dirty: false
				}
			};
		return {};
	}
	function persist() {
		try {
			localStorage.setItem(phaseKey, JSON.stringify(drafts));
		} catch {
			/* Backend autosave still works when device storage is full. */
		}
	}
	$effect(() => {
		const nextKey = `drawing-mashup:${runId}:${playerId}:${view.phase_id}`;
		if (nextKey === phaseKey) return;
		if (phaseKey) {
			try {
				localStorage.removeItem(phaseKey);
			} catch {
				/* Storage may be unavailable. */
			}
		}
		let next = serverDrafts(view);
		try {
			const saved = JSON.parse(localStorage.getItem(nextKey) ?? '{}') as Record<string, Draft>;
			for (const [key, draft] of Object.entries(next)) {
				const local = saved[key];
				if (local?.dirty && local.revision === draft.revision) next[key] = local;
				else if (
					local?.dirty &&
					local.revision + 1 === draft.revision &&
					JSON.stringify(local.inFlightValue) === JSON.stringify(draft.value)
				) {
					next[key] = {
						...local,
						revision: draft.revision,
						dirty: JSON.stringify(local.value) !== JSON.stringify(draft.value)
					};
				}
			}
		} catch {
			/* Restore the server copy if local data is unavailable or malformed. */
		}
		drafts = next;
		phaseKey = nextKey;
		pending = null;
		readyRequested = false;
		selected = 0;
		error = '';
		confirmAdvance = false;
		editing = false;
	});
	$effect(() => {
		if (!ack || ack.request_id === seenAck || ack.run_id !== runId) return;
		seenAck = ack.request_id;
		if (ack.request_id !== pending?.id) return;
		if (ack.status === 'ok') {
			if (pending.key && drafts[pending.key]) {
				const current = drafts[pending.key];
				drafts[pending.key] = {
					...current,
					revision: ack.revision ?? current.revision,
					dirty: JSON.stringify(current.value) !== JSON.stringify(pending.value)
				};
			}
			error = '';
		} else {
			error = ack.reason ?? 'error';
			readyRequested = false;
			if (ack.reason === 'closed' && ack.view?.paused && ack.view.phase_id === view.phase_id) {
				// Keep the local draft: a pause closes input only until the organizer resumes.
			} else if (
				ack.view &&
				(ack.reason === 'conflict' || ack.reason === 'closed' || ack.reason === 'stale')
			) {
				drafts = serverDrafts(ack.view);
				canvasVersion += 1;
			} else if (pending.key && drafts[pending.key]) drafts[pending.key].dirty = false;
		}
		pending = null;
		persist();
	});
	function update(key: string, value: DraftValue) {
		if (view.paused) return;
		if (key !== 'ballot' && ready) return;
		if (
			key !== 'prompt' &&
			key !== 'ballot' &&
			value &&
			getDrawingLimitUsage(value as DrawingSubmission).overLimit
		) {
			error = 'invalid_drawing';
			return;
		}
		drafts[key] = { ...drafts[key], value, revision: drafts[key]?.revision ?? 0, dirty: true };
		error = '';
		persist();
	}
	function command(action: string, extra: Record<string, unknown> = {}, key: string | null = null) {
		if (!connected || pending) return;
		const id = crypto.randomUUID();
		const payload = {
			type_: 'drawing_command',
			action,
			request_id: id,
			run_id: runId,
			phase_id: view.phase_id,
			...extra
		};
		pending = {
			id,
			key,
			value: key ? structuredClone($state.snapshot(drafts[key].value)) : undefined,
			payload,
			sent: Date.now()
		};
		if (key) {
			drafts[key].inFlightValue = pending.value;
			persist();
		}
		send(payload);
	}
	function flush() {
		if (!connected) return;
		if (pending) {
			if (Date.now() - pending.sent > 3000) {
				pending.sent = Date.now();
				send(pending.payload);
			}
			return;
		}
		if (view.paused || cannotVote) return;
		const entry = Object.entries(drafts).find(([, draft]) => draft.dirty);
		if (entry) {
			const [key, draft] = entry;
			if (key === 'prompt')
				command('prompt', { ...(draft.value as object), revision: draft.revision }, key);
			else if (key === 'ballot')
				command('ballot', { ballot: draft.value, matchup_id: view.matchup?.id }, key);
			else
				command('draw', { assignment_id: key, value: draft.value, revision: draft.revision }, key);
		} else if (readyRequested) {
			readyRequested = false;
			command('ready');
		}
	}
	onMount(() => {
		const timer = setInterval(flush, 400);
		const clock = setInterval(() => (now = Date.now() / 1000), 250);
		return () => {
			clearInterval(timer);
			clearInterval(clock);
		};
	});
	function finish() {
		readyRequested = true;
		editing = false;
		flush();
	}
	function control(action: string) {
		if (action === 'advance' && !confirmAdvance) {
			confirmAdvance = true;
			return;
		}
		command(action);
		confirmAdvance = false;
	}
	function commend(kind: 'topic' | 'criterion') {
		update('ballot', { ...ballot, [kind]: !ballot[kind] });
	}
	function pick(id: string) {
		update('ballot', { ...ballot, drawing_id: ballot.drawing_id === id ? null : id });
	}
</script>

{#snippet thumb(kind: 'topic' | 'criterion')}
	<button
		type="button"
		class="thumb"
		aria-pressed={ballot[kind]}
		aria-label={kind === 'topic'
			? $messages.drawingMashup.commendTopic
			: $messages.drawingMashup.commendCriterion}
		disabled={view.paused}
		onclick={() => commend(kind)}
	>
		<span aria-hidden="true">👍</span>
		{kind === 'topic' ? $messages.tv.topic : $messages.tv.plotTwist}
	</button>
{/snippet}

{#snippet doneButton()}
	<button
		type="button"
		class="phone-action"
		disabled={!canFinish || view.paused || !connected || readyRequested}
		onclick={finish}
	>
		{$messages.phone.done}
	</button>
{/snippet}

<section class="mashup" class:organizer data-drawing-phase={view.phase_id}>
	{#if view.phase === 'results'}
		<!-- The points stay on the TV until it has shown them. -->
		{#if ownArt && secondsLeft <= 5}
			<PhoneMessage>
				<p class="gain">+{ownArt.points.toLocaleString($locale)}</p>
			</PhoneMessage>
		{:else}
			<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
		{/if}
	{:else if isIntroPhase(view.phase)}
		<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
	{:else if cannotVote}
		<PhoneMessage mark="tv" title={$messages.phone.cantVote} />
	{:else if view.paused}
		<PhoneMessage mark="clock" title={$messages.tv.paused} />
	{:else if ready && !(editing && view.phase === 'voting')}
		<PhoneMessage mark="check" title={$messages.phone.done}>
			{#if view.phase === 'voting'}
				{@const picked = view.matchup?.drawings.findIndex((art) => art.id === ballot.drawing_id)}
				{#if picked !== undefined && picked >= 0}
					<AnswerCard text={$messages.phone.drawing(String.fromCharCode(65 + picked))} />
				{/if}
				<button type="button" class="change" onclick={() => (editing = true)}>
					{$messages.phone.changeAnswer}
				</button>
			{/if}
		</PhoneMessage>
	{:else if view.phase === 'writing'}
		<div class="fields">
			<label>
				{$messages.phone.topicToDraw}
				<textarea
					rows="2"
					maxlength="160"
					placeholder={$messages.phone.topicExample}
					value={prompt.topic}
					{disabled}
					oninput={(e) => update('prompt', { ...prompt, topic: e.currentTarget.value })}></textarea>
			</label>
			<label>
				{$messages.phone.twistToVote}
				<textarea
					rows="2"
					maxlength="240"
					placeholder={$messages.phone.twistExample}
					value={prompt.criterion}
					{disabled}
					oninput={(e) => update('prompt', { ...prompt, criterion: e.currentTarget.value })}
				></textarea>
			</label>
		</div>
		<div class="phone-actions">{@render doneButton()}</div>
	{:else if view.phase === 'drawing'}
		{#if active}
			<div class="topic">
				<h1>{drawingText(active.topic, 'topic', view.language)}</h1>
				<nav aria-label={$messages.drawingMashup.queue}>
					{#each view.assignments as art, i (art.id)}
						<button
							type="button"
							class:drawn={drafts[art.id]?.value}
							aria-pressed={selected === i}
							aria-label={`${$messages.drawingMashup.drawingOf(i + 1, view.assignments.length)}${drafts[art.id]?.value ? ' ✓' : ''}`}
							onclick={() => (selected = i)}
						>
							{i + 1}
						</button>
					{/each}
				</nav>
			</div>
			{#key `${phaseKey}:${active.id}:${canvasVersion}`}
				<DrawingInput
					{disabled}
					initialDrawing={drafts[active.id]?.value as DrawingSubmission | null}
					showSubmit={false}
					onSubmit={() => {}}
					onChange={(value) => update(active.id, value)}
				/>
			{/key}
		{/if}
		<div class="phone-actions">
			{#if last}
				{@render doneButton()}
			{:else}
				<button
					type="button"
					class="phone-action"
					class:quiet={!drafts[active?.id ?? '']?.value}
					class:nudge={moveOn}
					onclick={() => (selected += 1)}
				>
					{$messages.phone.nextDrawing}
				</button>
			{/if}
		</div>
	{:else if view.phase === 'voting' && view.matchup}
		<h1 class="twist">{drawingText(view.matchup.criterion, 'criterion', view.language)}</h1>
		<div class="ballot">
			<div class="choices" style:--count={Math.min(3, view.matchup.drawings.length)}>
				{#each view.matchup.drawings as art, i (art.id)}
					{@const letter = String.fromCharCode(65 + i)}
					<button
						type="button"
						class="drawing-choice"
						class:selected={ballot.drawing_id === art.id}
						disabled={art.own}
						aria-label={$messages.phone.drawing(letter)}
						aria-pressed={ballot.drawing_id === art.id}
						onclick={() => pick(art.id)}
					>
						<DrawingDisplay drawing={art.value} />
						<b>{letter}</b>
						{#if art.own}<small>{$messages.phone.yours}</small>{/if}
					</button>
				{/each}
			</div>
			{#if view.matchup.can_commend_topic || view.matchup.can_commend_criterion}
				<div class="thumbs">
					{#if view.matchup.can_commend_topic}{@render thumb('topic')}{/if}
					{#if view.matchup.can_commend_criterion}{@render thumb('criterion')}{/if}
				</div>
			{/if}
		</div>
		<div class="phone-actions">{@render doneButton()}</div>
	{/if}

	<p role="status" class="save-status" class:shown={!connected && dirty}>
		{!connected && dirty
			? $messages.drawingMashup.unsaved
			: pending || dirty
				? $messages.drawingMashup.saving
				: $messages.drawingMashup.saved}
	</p>
	{#if error}
		<p role="alert" class="problem">
			{$messages.drawingMashup[error as 'error'] ?? $messages.drawingMashup.error}
		</p>
	{/if}
</section>

{#if organizer}
	{#key view.phase_id}
		<button
			type="button"
			class="organizer-toggle"
			popovertarget={controlsId}
			aria-label={$messages.gameplay.organizerControls}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle
					cx="19"
					cy="12"
					r="2"
				/>
			</svg>
		</button>
		<div
			id={controlsId}
			popover="auto"
			class="organizer-panel"
			role="region"
			aria-label={$messages.gameplay.organizerControls}
			ontoggle={(event) => {
				if (event.newState === 'closed') confirmAdvance = false;
			}}
		>
			<button
				type="button"
				class="phone-action quiet"
				disabled={!connected || !!pending}
				onclick={() => control(view.paused ? 'resume' : 'pause')}
			>
				{view.paused ? $messages.drawingMashup.resume : $messages.drawingMashup.pause}
			</button>
			<button
				type="button"
				class="phone-action quiet"
				class:confirm={confirmAdvance}
				disabled={!connected || !!pending || dirty}
				onclick={() => control('advance')}
			>
				{confirmAdvance ? $messages.phone.endNow : $messages.drawingMashup.advance}
			</button>
			<button
				type="button"
				class="phone-action quiet"
				popovertarget={controlsId}
				popovertargetaction="hide"
			>
				{$messages.common.close}
			</button>
		</div>
	{/key}
{/if}

<style>
	.mashup {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 10px;
	}
	.organizer .phone-actions {
		padding-left: 62px;
	}
	.fields {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 24px;
		overflow-y: auto;
		padding-top: 14px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 10px;
		font-size: 18px;
		font-weight: 700;
	}
	textarea {
		min-height: 96px;
		border: 2px solid var(--party-border);
		border-radius: 18px;
		background: var(--party-surface);
		font-size: 22px;
		font-weight: 600;
		line-height: 1.3;
		outline: none;
		padding: 14px 18px;
		resize: none;
	}
	textarea:focus {
		border-color: var(--party-primary-ink);
	}
	textarea::placeholder {
		color: var(--party-subtle);
		opacity: 0.8;
	}
	.topic {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	h1 {
		min-width: 0;
		font-size: 21px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	nav {
		display: flex;
		flex-shrink: 0;
		gap: 6px;
	}
	nav button {
		width: 38px;
		height: 38px;
		border-radius: 12px;
		background: var(--party-surface);
		color: var(--party-subtle);
		font-size: 18px;
		font-weight: 700;
	}
	nav .drawn {
		color: var(--party-primary-ink);
	}
	nav [aria-pressed='true'] {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.nudge {
		background: var(--party-primary);
		animation: nudge 900ms ease-in-out infinite alternate;
		color: var(--party-on-primary);
	}
	.twist {
		flex-shrink: 0;
		padding-top: 6px;
		font-size: 28px;
	}
	.ballot {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		justify-content: safe center;
		gap: 16px;
		overflow-y: auto;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(var(--count), minmax(0, 1fr));
		gap: 8px;
	}
	.phone-actions .phone-action {
		padding: 0 8px;
		font-size: clamp(17px, 5vw, 22px);
		white-space: nowrap;
	}
	.drawing-choice {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		border-radius: 20px;
		background: var(--party-surface);
		padding: 8px 8px 12px;
	}
	.drawing-choice b {
		margin-top: auto;
		font-size: 34px;
		line-height: 1;
	}
	.drawing-choice small {
		color: var(--party-subtle);
		font-family: var(--font-body);
		font-size: 14px;
		font-weight: 600;
	}
	.drawing-choice:disabled {
		cursor: default;
		opacity: 0.5;
	}
	.selected {
		box-shadow: inset 0 0 0 3px var(--party-primary-ink);
	}
	.selected b {
		color: var(--party-primary-ink);
	}
	.thumbs {
		display: flex;
		gap: 8px;
	}
	.thumb {
		display: flex;
		height: 52px;
		flex: 1 1 0;
		align-items: center;
		justify-content: center;
		gap: 8px;
		border: 2px solid var(--party-border);
		border-radius: 16px;
		color: var(--party-subtle);
		font-family: var(--font-body);
		font-size: 16px;
		font-weight: 600;
	}
	.thumb span {
		filter: grayscale(1);
		font-size: 20px;
	}
	.thumb[aria-pressed='true'] {
		border-color: var(--party-primary-ink);
		color: var(--party-ink);
	}
	.thumb[aria-pressed='true'] span {
		filter: none;
	}
	.change {
		color: var(--party-subtle);
		font-family: var(--font-body);
		font-size: 17px;
		font-weight: 600;
		padding: 8px 16px;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.gain {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 104px;
		font-weight: 700;
		line-height: 1;
	}
	.save-status {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.save-status.shown {
		position: static;
		width: auto;
		height: auto;
		clip-path: none;
		color: var(--party-subtle);
		font-size: 14px;
		text-align: center;
	}
	.problem {
		color: var(--party-danger);
		font-size: 15px;
		font-weight: 600;
		text-align: center;
	}
	.organizer-toggle {
		position: absolute;
		bottom: calc(max(14px, env(safe-area-inset-bottom)) + 6px);
		left: max(18px, env(safe-area-inset-left));
		display: grid;
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: var(--party-surface);
		place-items: center;
	}
	.organizer-toggle svg {
		width: 24px;
		fill: var(--party-subtle);
	}
	.organizer-panel {
		position: fixed;
		top: auto;
		bottom: 90px;
		width: min(320px, calc(100vw - 36px));
		border-radius: 22px;
		background: var(--party-surface);
		box-shadow: 0 16px 40px var(--party-shadow);
		color: var(--party-ink);
		margin: 0 auto;
		padding: 14px;
	}
	.organizer-panel:popover-open {
		display: grid;
		gap: 10px;
	}
	.organizer-panel .quiet {
		background: var(--party-muted-control);
	}
	.organizer-panel .confirm {
		background: var(--party-danger);
		color: var(--party-on-danger);
	}
	@keyframes nudge {
		to {
			box-shadow: 0 0 0 6px color-mix(in srgb, var(--party-primary) 35%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nudge {
			animation: none;
		}
	}
</style>
