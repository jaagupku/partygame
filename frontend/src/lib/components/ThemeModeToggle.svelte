<script lang="ts">
	import { appColorMode, type AppColorMode } from '#lib/theme.js';
	import { messages } from '#lib/i18n.js';

	/** One button: each press moves on to the next of light, dark and "same as the device". */
	const order: AppColorMode[] = ['light', 'dark', 'system'];
	const icons: Record<AppColorMode, string> = {
		light:
			'M12 8a4 4 0 1 0 0.01 0ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
		dark: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
		system: 'M3 4h18v12H3zM9 20h6M12 16v4'
	};
	const label = $derived($messages.theme[$appColorMode]);
</script>

<button
	type="button"
	class="theme-mode-toggle"
	aria-label={`${$messages.theme.appTheme}: ${label}`}
	title={`${$messages.theme.appTheme}: ${label}`}
	onclick={() => appColorMode.set(order[(order.indexOf($appColorMode) + 1) % order.length])}
>
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[$appColorMode]} /></svg>
</button>

<style>
	button {
		display: grid;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		color: var(--party-subtle);
		place-items: center;
	}
	button:hover {
		color: var(--party-ink);
	}
	svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
