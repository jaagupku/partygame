<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';

	type Face = Pick<Player, 'name' | 'avatar_kind' | 'avatar_preset_key' | 'avatar_url'>;
	let {
		player,
		size,
		done = false,
		dim = false,
		ring = false
	}: { player: Face; size: number; done?: boolean; dim?: boolean; ring?: boolean } = $props();
</script>

<span class="face" class:dim class:halo={ring} style:--size={`${size}px`}>
	<Avatar
		name={player.name}
		avatarKind={player.avatar_kind}
		avatarPresetKey={player.avatar_preset_key}
		avatarUrl={player.avatar_url}
		sizeClass="tv-face"
	/>
	{#if done}
		<svg viewBox="0 0 30 30" aria-hidden="true">
			<circle cx="15" cy="15" r="14" />
			<path d="M9 15.5l4 4 8-8" />
		</svg>
	{/if}
</span>

<style>
	.face {
		position: relative;
		display: inline-block;
		width: var(--size);
		height: var(--size);
		flex-shrink: 0;
		border-radius: 50%;
	}
	.face :global(.tv-face) {
		width: 100%;
		height: 100%;
	}
	.dim :global(.tv-face) {
		opacity: 0.5;
	}
	.halo {
		box-shadow:
			0 0 0 5px var(--party-bg-a),
			0 0 0 10px var(--party-primary-ink);
	}
	svg {
		position: absolute;
		right: -6px;
		bottom: -6px;
		width: 30px;
		height: 30px;
		animation: check-pop 260ms cubic-bezier(0.2, 0.9, 0.2, 1.4) both;
	}
	circle {
		fill: var(--party-primary);
		stroke: var(--party-surface);
		stroke-width: 3;
	}
	path {
		fill: none;
		stroke: var(--party-on-primary);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	@keyframes check-pop {
		from {
			transform: scale(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		svg {
			animation: none;
		}
	}
</style>
