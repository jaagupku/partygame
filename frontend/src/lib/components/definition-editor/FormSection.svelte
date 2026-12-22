<script lang="ts">
	import type { Snippet } from 'svelte';

	let { id, label, children }: { id: string; label: string; children: Snippet } = $props();
</script>

<section {id} data-form-section aria-labelledby={`${id}-label`}>
	<h2 id={`${id}-label`}>{label}</h2>
	<div>{@render children()}</div>
</section>

<style>
	section {
		display: grid;
		border-bottom: 1px solid var(--ed-line);
		grid-template-columns: 84px minmax(0, 1fr);
		padding: 14px 0;
		scroll-margin-top: 4px;
	}
	section:last-of-type {
		border-bottom: 0;
	}
	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 700;
		line-height: var(--ed-height);
	}
	div {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 10px;
	}
	@media (max-width: 767px) {
		section {
			gap: 6px;
			grid-template-columns: minmax(0, 1fr);
			scroll-margin-top: 0;
		}
		h2 {
			line-height: 1.5;
		}
	}
</style>
