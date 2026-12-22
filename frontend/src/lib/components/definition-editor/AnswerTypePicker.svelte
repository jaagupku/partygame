<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import AnswerTypeIcon from './AnswerTypeIcon.svelte';
	import { getEvaluationDetailsForInputKind } from './helpers';

	let { kind, onselect }: { kind: PlayerInputKind; onselect: (kind: PlayerInputKind) => void } =
		$props();

	const KINDS: PlayerInputKind[] = [
		'radio',
		'checkbox',
		'text',
		'number',
		'ordering',
		'map',
		'drawing',
		'buzzer',
		'none'
	];
	const id = $props.id();
	let trigger: HTMLButtonElement;
	let list: HTMLElement;
	let open = $state(false);

	function scoringOf(option: PlayerInputKind) {
		if (option === 'none') return '';
		return getEvaluationDetailsForInputKind(option)
			.map((evaluation) => evaluation.label)
			.join(' · ');
	}

	function place(event: ToggleEvent) {
		open = event.newState === 'open';
		if (!open) return;
		const button = trigger.getBoundingClientRect();
		const room = innerHeight - button.bottom - 14;
		list.style.width = `${button.width}px`;
		list.style.left = `${button.left}px`;
		list.style.top = `${room < list.offsetHeight ? Math.max(8, innerHeight - list.offsetHeight - 8) : button.bottom + 6}px`;
		list.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
	}

	function moveFocus(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		const buttons = [...list.querySelectorAll('button')];
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		buttons.at((at + (event.key === 'ArrowDown' ? 1 : -1)) % buttons.length)?.focus();
	}
</script>

<button
	bind:this={trigger}
	class="ed-input trigger"
	type="button"
	popovertarget={id}
	aria-haspopup="listbox"
	aria-expanded={open}
	aria-label={`${$messages.editor.answerType}: ${$messages.editor.inputKinds[kind].label}`}
>
	<AnswerTypeIcon {kind} />
	<span>{$messages.editor.inputKinds[kind].label}</span>
	<iconify-icon icon="fluent:chevron-down-16-filled"></iconify-icon>
</button>
<div
	bind:this={list}
	{id}
	popover="auto"
	class="ed-menu"
	role="listbox"
	tabindex="-1"
	aria-label={$messages.editor.answerType}
	ontoggle={place}
	onkeydown={moveFocus}
>
	{#each KINDS as option (option)}
		<button
			type="button"
			role="option"
			aria-selected={option === kind}
			onclick={() => {
				list.hidePopover();
				if (option !== kind) onselect(option);
			}}
		>
			<AnswerTypeIcon kind={option} />
			<span>{$messages.editor.inputKinds[option].label}</span>
			<small>{scoringOf(option)}</small>
		</button>
	{/each}
</div>

<style>
	.trigger {
		display: flex;
		align-items: center;
		gap: 9px;
		font-weight: 600;
		text-align: left;
	}
	.trigger span {
		flex: 1;
	}
	.trigger iconify-icon:last-child {
		color: var(--party-subtle);
	}
	[popover] {
		position: fixed;
		inset: auto;
		margin: 0;
	}
	[aria-selected='true'] {
		background: var(--ed-control);
	}
	small {
		margin-left: auto;
		color: var(--party-subtle);
		font-size: 12px;
		font-weight: 500;
		text-align: right;
	}
	@media (max-width: 767px) {
		small {
			display: none;
		}
		.ed-menu button {
			min-height: 42px;
		}
	}
</style>
