<script lang="ts" generics="Value extends string">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';

	let {
		label,
		options,
		value,
		onselect,
		grow = false
	}: {
		label: string;
		options: { value: Value; label: string; icon?: string; recommended?: boolean }[];
		value: Value;
		onselect: (value: Value) => void;
		/** Fill the row, each choice as wide as the others. */
		grow?: boolean;
	} = $props();
</script>

<div class={['segmented', { grow }]} role="group" aria-label={label}>
	{#each options as option (option.value)}
		<button
			type="button"
			aria-pressed={option.value === value}
			onclick={() => onselect(option.value)}
		>
			{#if option.icon}<iconify-icon icon={option.icon}></iconify-icon>{/if}
			<span>{option.label}</span>
			{#if option.recommended}
				<iconify-icon
					class="star"
					icon="fluent:star-16-filled"
					role="img"
					aria-label={$messages.editor.recommended}
					title={$messages.editor.recommended}
				></iconify-icon>
			{/if}
		</button>
	{/each}
</div>

<style>
	.segmented {
		display: flex;
		min-width: 0;
		min-height: var(--ed-height);
		gap: 2px;
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
		padding: 2px;
	}
	.grow {
		flex: 1;
	}
	.grow button {
		flex: 1 1 auto;
	}
	button {
		display: flex;
		min-width: 0;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border-radius: 6px;
		color: var(--party-subtle);
		font-size: 13px;
		font-weight: 600;
		padding: 0 12px;
		white-space: nowrap;
	}
	button:hover {
		color: var(--party-ink);
	}
	button[aria-pressed='true'] {
		background: var(--ed-picked);
		color: var(--ed-picked-ink);
	}
	.star {
		font-size: 11px;
	}
	@media (max-width: 767px) {
		.segmented {
			flex-wrap: wrap;
		}
		button {
			flex: 1 1 auto;
			min-height: 34px;
			padding: 0 8px;
		}
	}
</style>
