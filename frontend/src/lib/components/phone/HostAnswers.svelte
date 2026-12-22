<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import DrawingDisplay from '#lib/components/DrawingDisplay.svelte';
	import { hasOptions, playerAnswer, toList, toMapAnswer } from '#lib/components/tv/step-view.js';
	import { locale, messages } from '#lib/i18n.js';
	import OptionShape from './OptionShape.svelte';

	/** Every answer so far, oldest first, so a new one never moves the row under a finger. */
	let {
		step,
		items,
		players,
		correct,
		shownId,
		judging = false,
		verdicts = {},
		isReviewed,
		onshow,
		onreview
	}: {
		step: RuntimeStepState;
		items: SubmissionItem[];
		players: Map<string, Player>;
		correct?: unknown;
		/** Whose answer the TV shows now. */
		shownId?: string;
		/** The host decides who is right. */
		judging?: boolean;
		verdicts?: Record<string, boolean>;
		isReviewed: (playerId: string) => boolean;
		/** Left out when the TV has no place for an answer, as on the reveal. */
		onshow?: (playerId: string | undefined) => void;
		onreview: (playerId: string, accepted: boolean) => void;
	} = $props();

	const drawing = $derived(step.input_kind === 'drawing');
	const optioned = $derived(
		!step.price_mode &&
			!step.calorie_mode &&
			(hasOptions(step) || (step.input_kind === 'ordering' && step.input_options.length > 0))
	);
	const place = $derived(toMapAnswer(correct)?.correct_point);

	function picked(value: unknown) {
		const used = new Set<number>();
		return toList(value).map((option) => {
			const index = step.input_options.findIndex((entry, at) => entry === option && !used.has(at));
			used.add(index);
			return { option, index };
		});
	}
</script>

{#snippet icon(path: string)}
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
{/snippet}

{#snippet face(player: Player | undefined, sizeClass: string)}
	<Avatar
		name={player?.name ?? ''}
		avatarKind={player?.avatar_kind}
		avatarPresetKey={player?.avatar_preset_key}
		avatarUrl={player?.avatar_url}
		{sizeClass}
	/>
{/snippet}

{#snippet content(item: SubmissionItem, player: Player | undefined, text: string)}
	{#if drawing}
		<span class="paper"><DrawingDisplay drawing={item.value} /></span>
		<span class="artist">
			{@render face(player, 'h-7 w-7')}
			<b>{player?.name}</b>
			{#if onshow}{@render icon('M3 5h18v12H3zM8 21h8M12 17v4')}{/if}
		</span>
	{:else}
		{@render face(player, 'h-10 w-10')}
		<span class="said">
			<small>{player?.name}</small>
			{#if optioned && toList(item.value).length}
				<span class="picks">
					{#each picked(item.value) as pick, at (at)}
						<span class="pick">
							{#if pick.index >= 0}<OptionShape index={pick.index} size={26} />{/if}
							{pick.option}
						</span>
					{/each}
				</span>
			{:else}
				<span class="value">{text}</span>
			{/if}
		</span>
		{#if onshow}{@render icon('M3 5h18v12H3zM8 21h8M12 17v4')}{/if}
	{/if}
{/snippet}

{#snippet mark(playerId: string, name: string, right: boolean)}
	<button
		type="button"
		class="mark"
		class:yes={right}
		class:on={isReviewed(playerId) && verdicts[playerId] === right}
		disabled={isReviewed(playerId)}
		aria-label={`${right ? $messages.hostPhone.right : $messages.hostPhone.wrong}: ${name}`}
		onclick={() => onreview(playerId, right)}
	>
		{@render icon(right ? 'M4 12.5l5 5L20 6.5' : 'M6 6l12 12M18 6L6 18')}
	</button>
{/snippet}

<ul class:drawing>
	{#each items as item (item.player_id)}
		{@const player = players.get(item.player_id)}
		{@const text = drawing ? '' : playerAnswer(step, item.value, $locale, place)}
		{@const shown = Boolean(onshow) && shownId === item.player_id}
		<li class:shown data-player-id={item.player_id}>
			{#if onshow}
				<button
					type="button"
					class="answer"
					aria-pressed={shown}
					aria-label={[$messages.hostPhone.showOnTv(player?.name ?? ''), text]
						.filter(Boolean)
						.join(': ')}
					onclick={() => onshow(shown ? undefined : item.player_id)}
				>
					{@render content(item, player, text)}
				</button>
			{:else}
				<div class="answer">{@render content(item, player, text)}</div>
			{/if}
			{#if judging}
				<div class="marks">
					{@render mark(item.player_id, player?.name ?? '', false)}
					{@render mark(item.player_id, player?.name ?? '', true)}
				</div>
			{/if}
		</li>
	{/each}
</ul>

<style>
	ul {
		display: flex;
		min-height: 64px;
		flex: 1;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
		scrollbar-width: none;
	}
	li {
		display: flex;
		min-height: 64px;
		flex-shrink: 0;
		align-items: center;
		gap: 8px;
		border-radius: 18px;
		background: var(--party-surface);
		padding-right: 10px;
	}
	.shown {
		box-shadow: inset 0 0 0 2px var(--party-primary-ink);
	}
	.answer {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		align-self: stretch;
		gap: 10px;
		border-radius: 18px;
		padding: 8px 0 8px 12px;
		font-family: var(--font-body);
		text-align: left;
	}
	.said {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 3px;
		font-size: 18px;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	small {
		color: var(--party-subtle);
		font-size: 14px;
		font-weight: 600;
		line-height: 1.15;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 5px 12px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	svg {
		width: 24px;
		height: 24px;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.answer svg {
		margin-right: 4px;
		color: var(--party-subtle);
	}
	.shown .answer svg {
		color: var(--party-primary-ink);
		stroke-width: 2.4;
	}
	.marks {
		display: flex;
		flex-shrink: 0;
		gap: 8px;
	}
	.mark {
		display: grid;
		width: 48px;
		height: 48px;
		border-radius: 14px;
		background: var(--party-muted-control);
		place-items: center;
	}
	.mark svg {
		stroke-width: 3;
	}
	.mark:disabled {
		cursor: default;
		opacity: 0.45;
	}
	.mark.on {
		background: var(--party-danger);
		color: var(--party-on-danger);
		opacity: 1;
	}
	.mark.yes.on {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}

	/* Drawings: two papers side by side, each with the shape of the phone it was made on. */
	.drawing {
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		align-items: start;
		gap: 10px;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.drawing li {
		flex-direction: column;
		align-items: stretch;
		gap: 0;
		padding: 0;
	}
	.drawing .answer {
		flex-direction: column;
		align-items: stretch;
		gap: 8px;
		padding: 8px 8px 10px;
	}
	.artist {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.artist b {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 16px;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.drawing .marks {
		padding: 0 8px 8px;
	}
	.drawing .mark {
		width: auto;
		flex: 1;
	}
</style>
