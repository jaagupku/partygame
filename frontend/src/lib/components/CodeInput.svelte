<script lang="ts">
	import { messages } from '#lib/i18n.js';

	/** The five-letter lobby code: one real field under five boxes, so pasting and autofill work. */
	let {
		value = $bindable(),
		large = false,
		autofocus = false
	}: { value: string; large?: boolean; autofocus?: boolean } = $props();

	const LENGTH = 5;
	let focused = $state(false);
	const cursor = $derived(Math.min(value.length, LENGTH - 1));

	function clean(event: Event & { currentTarget: HTMLInputElement }) {
		value = event.currentTarget.value.replace(/\s/g, '').toUpperCase().slice(0, LENGTH);
		event.currentTarget.value = value;
	}
	const focusOnOpen = (node: HTMLInputElement) => {
		if (autofocus && window.matchMedia?.('(pointer: fine)').matches) node.focus();
	};
</script>

<div class="code" class:large>
	{#each { length: LENGTH } as _, index (index)}
		<span class="box" class:active={focused && index === cursor} aria-hidden="true">
			{#if value[index]}{value[index]}{:else if focused && index === cursor}<i></i>{/if}
		</span>
	{/each}
	<input
		{value}
		oninput={clean}
		onfocus={() => (focused = true)}
		onblur={() => (focused = false)}
		use:focusOnOpen
		type="text"
		autocomplete="off"
		autocapitalize="characters"
		spellcheck="false"
		title={$messages.join.joinCode}
		aria-label={$messages.join.joinCode}
	/>
</div>

<style>
	.code {
		--box: 72px;
		position: relative;
		display: grid;
		width: 100%;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 8px;
	}
	.box {
		display: grid;
		height: var(--box);
		border: 2px solid var(--party-border);
		border-radius: 16px;
		background: var(--party-surface);
		font-family: var(--font-display);
		font-size: 32px;
		font-weight: 700;
		place-items: center;
	}
	.active {
		border-color: var(--party-primary-ink);
	}
	i {
		width: 3px;
		height: 32px;
		background: var(--party-primary-ink);
		animation: blink 1.1s steps(2, jump-none) infinite;
	}
	input {
		position: absolute;
		inset: 0;
		width: 100%;
		background: transparent;
		caret-color: transparent;
		color: transparent;
		cursor: text;
		font-size: 16px;
		outline: none;
	}
	input::selection {
		background: transparent;
	}
	@media (min-width: 720px) {
		.large {
			--box: 112px;
			width: 536px;
			gap: 14px;
		}
		.large .box {
			border-radius: 22px;
			font-size: 52px;
		}
		.large i {
			height: 48px;
		}
	}
	@keyframes blink {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		i {
			animation: none;
		}
	}
</style>
