<script lang="ts">
	let {
		label,
		value,
		oninput,
		suffix,
		min,
		max,
		step,
		placeholder,
		hideLabel = false,
		wrong = false,
		width
	}: {
		label: string;
		value: number | null | undefined;
		/** The number, or undefined once the field is empty. */
		oninput: (value: number | undefined) => void;
		suffix?: string;
		min?: number;
		max?: number;
		step?: number | 'any';
		placeholder?: string;
		hideLabel?: boolean;
		wrong?: boolean;
		width?: string;
	} = $props();

	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		const raw = event.currentTarget.value.trim();
		// While "-" or "1e" is being typed the browser reports an empty value.
		if (!raw) {
			if (!event.currentTarget.validity.badInput) oninput(undefined);
			return;
		}
		const parsed = Number(raw);
		if (!Number.isFinite(parsed)) return;
		oninput(Math.min(max ?? parsed, Math.max(min ?? parsed, parsed)));
	}
</script>

<label class="ed-field" style:width style:flex-shrink={width ? 0 : undefined}>
	{#if !hideLabel}<span class="ed-label">{label}</span>{/if}
	<span class={['ed-suffix', { wrong }]}>
		<input
			type="number"
			aria-label={hideLabel ? label : undefined}
			value={value ?? ''}
			{min}
			{max}
			step={step ?? 'any'}
			{placeholder}
			oninput={handleInput}
		/>
		{#if suffix}<span>{suffix}</span>{/if}
	</span>
</label>
