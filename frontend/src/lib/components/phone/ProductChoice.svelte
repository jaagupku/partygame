<script lang="ts">
	import { optionColor } from '#lib/components/tv/options.js';
	import OptionShape from './OptionShape.svelte';

	let {
		products,
		selected,
		disabled,
		onpick
	}: {
		products: { id: string; title: string; image_url: string }[];
		selected: string | null;
		disabled: boolean;
		onpick: (id: string) => void;
	} = $props();
</script>

<div class="products">
	{#each products as product, index (product.id)}
		<button
			type="button"
			class:selected={selected === product.id}
			style:background={optionColor(index)}
			{disabled}
			aria-label={product.title}
			aria-pressed={selected === product.id}
			onclick={() => onpick(product.id)}
		>
			<span class="picture"><img src={product.image_url} alt="" /></span>
			<span class="text"><OptionShape {index} size={52} /><b>{product.title}</b></span>
		</button>
	{/each}
</div>

<style>
	.products {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-auto-rows: minmax(0, 1fr);
		gap: 12px;
	}
	button {
		display: flex;
		min-height: 0;
		gap: 16px;
		border-radius: 24px;
		color: var(--party-tile-ink);
		padding: 12px;
		text-align: left;
		transition: transform 100ms ease;
	}
	button:active:enabled {
		transform: scale(0.98);
	}
	button:disabled {
		cursor: default;
		opacity: 0.55;
	}
	.selected {
		box-shadow:
			0 0 0 3px var(--party-bg-a),
			0 0 0 6px var(--party-primary-ink);
	}
	.picture {
		width: 46%;
		height: 100%;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 16px;
		background: var(--party-paper);
		padding: 10px;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.text {
		display: flex;
		min-width: 0;
		height: 100%;
		flex: 1;
		flex-direction: column;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 2px;
	}
	b {
		display: -webkit-box;
		overflow: hidden;
		font-family: var(--font-body);
		font-size: 21px;
		line-height: 1.15;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}
</style>
