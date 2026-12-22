<script lang="ts">
	import { optionColor } from '#lib/components/tv/options.js';

	let {
		options,
		selected,
		disabled,
		ontoggle
	}: {
		options: string[];
		selected: string[];
		disabled: boolean;
		ontoggle: (option: string) => void;
	} = $props();
</script>

<div class="list">
	{#each options as option, index (index)}
		{@const on = selected.includes(option)}
		<button
			type="button"
			role="checkbox"
			aria-checked={on}
			class:on
			style:--tile={optionColor(index)}
			{disabled}
			onclick={() => ontoggle(option)}
		>
			<span class="box">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>
			</span>
			<span class="text">{option}</span>
			<span class="number" aria-hidden="true">{index + 1}</span>
		</button>
	{/each}
</div>

<style>
	.list {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
	}
	button {
		display: flex;
		min-height: 46px;
		max-height: 76px;
		flex: 1 1 0;
		align-items: center;
		gap: 14px;
		border: 2px solid transparent;
		border-radius: 18px;
		background: var(--party-surface);
		color: var(--party-ink);
		padding: 2px 16px;
		text-align: left;
	}
	.on {
		border-color: var(--tile);
		background: color-mix(in srgb, var(--tile) 16%, var(--party-surface));
	}
	button:disabled {
		cursor: default;
		opacity: 0.6;
	}
	.box {
		display: grid;
		width: 34px;
		height: 34px;
		flex-shrink: 0;
		border: 4px solid var(--tile);
		border-radius: 10px;
		place-items: center;
	}
	.on .box {
		background: var(--tile);
	}
	svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: var(--party-tile-ink);
		stroke-width: 3.4;
		stroke-linecap: round;
		stroke-linejoin: round;
		visibility: hidden;
	}
	.on svg {
		visibility: visible;
	}
	.text {
		display: -webkit-box;
		min-width: 0;
		overflow: hidden;
		font-family: var(--font-body);
		font-size: clamp(15px, 2.4dvh, 20px);
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.number {
		margin-left: auto;
		color: var(--party-subtle);
		font-size: 18px;
		font-weight: 700;
	}
</style>
