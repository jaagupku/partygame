<script lang="ts">
	import 'iconify-icon';

	type Item = {
		label: string;
		icon: string;
		hint?: string;
		danger?: boolean;
		disabled?: boolean;
		onclick: () => void;
	};

	let {
		label,
		items,
		small = false
	}: {
		label: string;
		/** `null` draws a line between groups. */
		items: (Item | null)[];
		small?: boolean;
	} = $props();

	const id = $props.id();
	let menu: HTMLElement;
	let trigger: HTMLButtonElement;

	/** A popover sits above everything, so it has to be told where its button is. */
	function place(event: ToggleEvent) {
		if (event.newState !== 'open') return;
		const button = trigger.getBoundingClientRect();
		const box = menu.getBoundingClientRect();
		const below = button.bottom + 6;
		menu.style.left = `${Math.max(8, Math.min(button.right - box.width, innerWidth - box.width - 8))}px`;
		menu.style.top = `${below + box.height > innerHeight ? Math.max(8, button.top - box.height - 6) : below}px`;
		menu.style.visibility = 'visible';
	}

	function moveFocus(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		const buttons = [...menu.querySelectorAll<HTMLButtonElement>('button:enabled')];
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		buttons.at((at + (event.key === 'ArrowDown' ? 1 : -1)) % buttons.length)?.focus();
	}
</script>

<button
	bind:this={trigger}
	type="button"
	class={['ed-btn ghost icon', { small }]}
	aria-label={label}
	title={label}
	popovertarget={id}
>
	<iconify-icon icon="fluent:more-horizontal-16-filled"></iconify-icon>
</button>
<div
	bind:this={menu}
	{id}
	popover="auto"
	class="ed-menu"
	role="menu"
	tabindex="-1"
	ontoggle={place}
	onbeforetoggle={(event) => {
		if (event.newState === 'open') menu.style.visibility = 'hidden';
	}}
	onkeydown={moveFocus}
>
	{#each items as item, index (index)}
		{#if item}
			<button
				type="button"
				role="menuitem"
				class={{ danger: item.danger }}
				disabled={item.disabled}
				onclick={() => {
					menu.hidePopover();
					item.onclick();
				}}
			>
				<iconify-icon icon={item.icon}></iconify-icon>
				<span>{item.label}</span>
				{#if item.hint}<kbd>{item.hint}</kbd>{/if}
			</button>
		{:else}<hr />{/if}
	{/each}
</div>

<style>
	[popover] {
		position: fixed;
		inset: auto;
		margin: 0;
	}
	kbd {
		margin-left: auto;
		color: var(--party-subtle);
		font-size: 12px;
	}
</style>
