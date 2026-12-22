<script lang="ts">
	import { avatarColor, getAvatarSrc } from '#lib/avatar-presets.js';
	import { messages } from '#lib/i18n.js';

	interface AvatarProps {
		name: string;
		avatarKind?: string | null;
		avatarPresetKey?: string | null;
		avatarUrl?: string | null;
		sizeClass?: string;
		className?: string;
	}

	let {
		name,
		avatarKind = null,
		avatarPresetKey = null,
		avatarUrl = null,
		sizeClass = 'h-12 w-12',
		className = ''
	}: AvatarProps = $props();

	const src = $derived(getAvatarSrc(avatarKind, avatarPresetKey, avatarUrl));
	const initials = $derived(
		name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part.charAt(0).toUpperCase())
			.join('') || '?'
	);
</script>

<div
	class={`avatar-shell ${sizeClass} ${className}`}
	style:background={avatarColor(name)}
	aria-label={`${$messages.join.avatar}: ${name}`}
	role="img"
>
	{#if src}
		<img class="avatar-image" class:preset={avatarKind !== 'custom'} {src} alt="" />
	{:else}
		<span class="avatar-fallback">{initials}</span>
	{/if}
</div>

<style>
	.avatar-shell {
		display: grid;
		container-type: size;
		place-items: center;
		flex: none;
		overflow: hidden;
		border-radius: 999px;
	}

	.avatar-image {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/* Leaves a ring of the player's colour: several players can pick the same animal. */
	.preset {
		width: 86%;
		height: 86%;
	}

	.avatar-fallback {
		font-family: var(--font-display);
		font-size: 42cqmin;
		font-weight: 700;
		color: var(--party-tile-ink);
	}
</style>
