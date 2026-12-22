<script lang="ts">
	import type { Snippet } from 'svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import { locale, messages } from '#lib/i18n.js';
	import TimeLine from './TimeLine.svelte';

	let {
		player,
		place,
		score = 0,
		timer,
		overlap = false,
		header,
		children,
		corner
	}: {
		player?: Player;
		place?: number;
		score?: number;
		timer?: RuntimeStepState['timer'];
		/** The screen fills the whole height and leaves room for the corner button itself. */
		overlap?: boolean;
		/** Replaces name, place and points. */
		header?: Snippet;
		children: Snippet;
		corner?: Snippet;
	} = $props();

	const placeLabel = $derived(place ? $messages.phone.place(place) : '–');
	const points = $derived(score.toLocaleString($locale));
</script>

<div class="phone" class:overlap class:cornered={Boolean(corner)}>
	{#if header}{@render header()}
	{:else if player}
		<header>
			<Avatar
				name={player.name}
				avatarKind={player.avatar_kind}
				avatarPresetKey={player.avatar_preset_key}
				avatarUrl={player.avatar_url}
				sizeClass="h-12 w-12"
			/>
			<p class="name">{player.name}</p>
			<p class="pill" role="img" aria-label={$messages.phone.yourPlace(placeLabel)}>
				{placeLabel}
			</p>
			<p class="pill points" role="img" aria-label={$messages.phone.yourPoints(points)}>
				{points}<small>{$messages.phone.pts}</small>
			</p>
		</header>
	{/if}
	{#if timer}<TimeLine {timer} />{/if}
	<main>{@render children()}</main>
	{#if corner}<div class="corner">{@render corner()}</div>{/if}
</div>

<style>
	.phone {
		position: relative;
		display: flex;
		height: var(--phone-height, 100dvh);
		flex-direction: column;
		gap: 14px;
		padding: max(14px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right))
			max(14px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left));
		color: var(--party-ink);
	}
	/* Room for the reaction button below the answers. */
	.cornered:not(.overlap) {
		padding-bottom: calc(max(14px, env(safe-area-inset-bottom)) + 78px);
	}
	header {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 12px;
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 18px;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pill {
		display: flex;
		height: 48px;
		flex-shrink: 0;
		align-items: center;
		gap: 5px;
		border-radius: 14px;
		background: var(--party-surface);
		font-family: var(--font-display);
		font-size: 24px;
		font-weight: 700;
		padding: 0 14px;
	}
	.points {
		color: var(--party-primary-ink);
	}
	small {
		color: var(--party-subtle);
		font-family: var(--font-body);
		font-size: 14px;
		font-weight: 600;
	}
	main {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	.corner {
		position: absolute;
		right: max(18px, env(safe-area-inset-right));
		bottom: max(14px, env(safe-area-inset-bottom));
		z-index: 20;
	}
</style>
