<script lang="ts">
	let {
		label,
		shown,
		value,
		min,
		max,
		step,
		oninput
	}: {
		label: string;
		/** The value as people read it, e.g. "32 px". */
		shown: string;
		value: number;
		min: number;
		max: number;
		step: number;
		oninput: (value: number) => void;
	} = $props();
</script>

<label class="ed-field">
	<span class="top"><span class="ed-label">{label}</span><b>{shown}</b></span>
	<input
		type="range"
		{min}
		{max}
		{step}
		{value}
		aria-valuetext={shown}
		oninput={(event) => oninput(Number(event.currentTarget.value))}
	/>
</label>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		font-size: 12px;
	}
	b {
		font-weight: 600;
	}
	input {
		width: 100%;
		height: 28px;
		accent-color: var(--party-primary-ink);
		cursor: pointer;
	}
</style>
