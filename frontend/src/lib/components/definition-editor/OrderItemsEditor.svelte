<script lang="ts">
	import 'iconify-icon';
	import { flip } from 'svelte/animate';
	import { messages } from '#lib/i18n.js';
	import { MAX_OPTIONS, MIN_OPTIONS, getOrderingAnswer } from './helpers';
	import {
		addInputOption,
		removeInputOption,
		renameOrderingItem,
		setOrderingAnswerOrder,
		shuffleOrderingStart,
		startsInCorrectOrder
	} from './step-edits';

	let { step }: { step: StepDefinition } = $props();

	let list: HTMLElement;
	let dragged = $state<number | null>(null);
	let target = $state<number | null>(null);

	const options = $derived(step.player_input.options);
	const scored = $derived(step.evaluation.type_ === 'ordering_match');
	const answer = $derived(scored ? getOrderingAnswer(step) : options);

	/** For each place in the correct order, which option stands there. Items may repeat. */
	let lastOrder: number[] = [];
	const order = $derived.by(() => {
		const known =
			lastOrder.length === options.length &&
			lastOrder.every((option, place) => options[option] === answer[place]);
		if (!known) {
			const left = options.map((_, index) => index);
			lastOrder = answer.map(
				(item) =>
					left.splice(
						Math.max(
							0,
							left.findIndex((option) => options[option] === item)
						),
						1
					)[0]
			);
		}
		return lastOrder;
	});

	function move(from: number, to: number) {
		if (to < 0 || to >= answer.length || from === to) return;
		const next = [...answer];
		next.splice(to, 0, ...next.splice(from, 1));
		lastOrder = [...order];
		lastOrder.splice(to, 0, ...lastOrder.splice(from, 1));
		if (scored) setOrderingAnswerOrder(step, next);
		else step.player_input.options = next;
	}

	function placeAt(clientY: number) {
		const rows = [...list.querySelectorAll('li')];
		const at = rows.findIndex((row) => clientY < row.getBoundingClientRect().bottom);
		return at < 0 ? rows.length - 1 : at;
	}

	function endDrag() {
		if (dragged !== null && target !== null) move(dragged, target);
		dragged = target = null;
	}
</script>

{#if scored}<p class="ed-label">{$messages.editor.correctOrder}</p>{/if}
<ol bind:this={list}>
	{#each order as option, place (option)}
		<li
			animate:flip={{ duration: 160 }}
			class={{ dragged: dragged === place, target: target === place && dragged !== place }}
		>
			<button
				type="button"
				class="grip"
				aria-label={$messages.editor.drag}
				title={$messages.editor.drag}
				onpointerdown={(event) => {
					event.preventDefault();
					event.currentTarget.setPointerCapture(event.pointerId);
					dragged = target = place;
				}}
				onpointermove={(event) => {
					if (dragged !== null) target = placeAt(event.clientY);
				}}
				onpointerup={endDrag}
				onpointercancel={() => (dragged = target = null)}
				onkeydown={(event) => {
					if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
					event.preventDefault();
					move(place, place + (event.key === 'ArrowUp' ? -1 : 1));
				}}
			>
				<iconify-icon icon="fluent:re-order-dots-vertical-16-filled"></iconify-icon>
			</button>
			<b>{place + 1}</b>
			<input
				type="text"
				value={options[option]}
				aria-label={$messages.editor.itemName(place + 1)}
				placeholder={$messages.editor.itemName(place + 1)}
				oninput={(event) => renameOrderingItem(step, place, option, event.currentTarget.value)}
			/>
			<button
				type="button"
				class="ed-btn ghost small icon"
				disabled={place === 0}
				aria-label={$messages.editor.moveItemUp(place + 1)}
				onclick={() => move(place, place - 1)}
			>
				<iconify-icon icon="fluent:arrow-up-16-regular"></iconify-icon>
			</button>
			<button
				type="button"
				class="ed-btn ghost small icon"
				disabled={place === order.length - 1}
				aria-label={$messages.editor.moveItemDown(place + 1)}
				onclick={() => move(place, place + 1)}
			>
				<iconify-icon icon="fluent:arrow-down-16-regular"></iconify-icon>
			</button>
			<button
				type="button"
				class="ed-btn ghost small icon"
				disabled={options.length <= MIN_OPTIONS}
				aria-label={$messages.editor.removeItem(place + 1)}
				onclick={() => removeInputOption(step, option)}
			>
				<iconify-icon icon="fluent:dismiss-16-filled"></iconify-icon>
			</button>
		</li>
	{/each}
</ol>
<div class="ed-line">
	<button
		type="button"
		class="ed-btn ghost"
		disabled={options.length >= MAX_OPTIONS}
		onclick={() => addInputOption(step)}
	>
		<iconify-icon icon="fluent:add-16-filled"></iconify-icon>{$messages.editor.item}
	</button>
	<span class="ed-label">{$messages.editor.countOf(options.length, MAX_OPTIONS)}</span>
</div>
{#if scored}
	<!-- Nothing else mixes the items: players get them in this order. -->
	<div class="start">
		<p class={{ solved: startsInCorrectOrder(step) }}>
			<span>{$messages.editor.playersStartWith}</span>
			{options.join(' · ')}
		</p>
		<button type="button" class="ed-btn small" onclick={() => shuffleOrderingStart(step)}>
			<iconify-icon icon="fluent:arrow-shuffle-16-filled"></iconify-icon>{$messages.editor.shuffle}
		</button>
	</div>
{/if}

<style>
	ol {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	li {
		display: flex;
		height: calc(var(--ed-height) + 2px);
		align-items: center;
		gap: 4px;
		border: 1px solid var(--ed-edge);
		border-radius: 9px;
		background: var(--ed-field);
		padding: 0 4px;
	}
	li:focus-within {
		border-color: var(--party-primary-ink);
	}
	.dragged {
		opacity: 0.45;
	}
	.target {
		border-color: var(--party-primary-ink);
		background: var(--ed-control);
	}
	.grip {
		display: grid;
		width: 26px;
		height: 100%;
		color: var(--party-subtle);
		cursor: grab;
		place-items: center;
		touch-action: none;
	}
	b {
		width: 18px;
		color: var(--party-primary-ink);
		font-variant-numeric: tabular-nums;
	}
	input {
		min-width: 0;
		height: 100%;
		flex: 1;
		background: transparent;
		font-size: 14px;
		outline: none !important;
	}
	.start {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.start p {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.start span {
		color: var(--party-subtle);
		margin-right: 4px;
	}
	.solved {
		color: var(--party-caution-ink);
	}
	@media (max-width: 767px) {
		input {
			font-size: 16px;
		}
	}
</style>
