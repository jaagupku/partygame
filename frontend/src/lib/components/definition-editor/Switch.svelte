<script lang="ts">
	let {
		label,
		checked = $bindable(false),
		onchange
	}: { label: string; checked?: boolean; onchange?: (checked: boolean) => void } = $props();

	function toggle() {
		checked = !checked;
		onchange?.(checked);
	}
</script>

<button type="button" role="switch" aria-checked={checked} onclick={toggle}>
	<span class="track"></span>
	{label}
</button>

<style>
	button {
		display: flex;
		min-height: 32px;
		align-items: center;
		gap: 8px;
		color: var(--party-ink);
		font-size: 13px;
		font-weight: 500;
		text-align: left;
	}
	.track {
		position: relative;
		width: 32px;
		height: 18px;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--ed-edge);
		transition: background-color 120ms ease;
	}
	.track::after {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--party-paper);
		content: '';
		transition: transform 120ms ease;
	}
	button[aria-checked='true'] .track {
		background: var(--ed-on);
	}
	button[aria-checked='true'] .track::after {
		background: var(--ed-on-ink);
		transform: translateX(14px);
	}
</style>
