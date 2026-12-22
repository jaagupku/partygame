<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { messages } from '#lib/i18n.js';

	/** Who the host is still waiting for: one row that scrolls sideways, or everyone at once. */
	let { players, large = false }: { players: Player[]; large?: boolean } = $props();

	let list = $state<HTMLUListElement>();
	let width = $state(0);
	let more = $state(false);
	function measure() {
		more = Boolean(
			!large && list && list.scrollWidth - list.clientWidth - Math.abs(list.scrollLeft) > 2
		);
	}
	$effect(() => {
		void width;
		void players;
		measure();
	});
</script>

<ul
	bind:this={list}
	bind:clientWidth={width}
	class:large
	class:more
	aria-label={$messages.hostPhone.stillWaiting}
	onscroll={measure}
>
	{#each players as player (player.id)}
		<li data-player-id={player.id}>
			<span>
				<Avatar
					name={player.name}
					avatarKind={player.avatar_kind}
					avatarPresetKey={player.avatar_preset_key}
					avatarUrl={player.avatar_url}
					sizeClass={large ? 'h-[34px] w-[34px]' : 'h-7 w-7'}
				/>
			</span>
			<p>{player.name}</p>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: flex;
		min-width: 0;
		flex: 1;
		gap: 8px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.more {
		mask-image: linear-gradient(90deg, #000 86%, transparent);
	}
	.large {
		min-height: 64px;
		flex-wrap: wrap;
		align-content: flex-start;
		gap: 10px;
		overflow: hidden auto;
	}
	li {
		display: flex;
		height: 44px;
		max-width: 100%;
		flex-shrink: 0;
		align-items: center;
		gap: 8px;
		border: 2px dashed color-mix(in srgb, var(--party-subtle) 50%, transparent);
		border-radius: 999px;
		padding: 0 14px 0 6px;
		color: var(--party-subtle);
		font-size: 16px;
		font-weight: 600;
	}
	.large li {
		height: 52px;
		font-size: 18px;
	}
	span {
		opacity: 0.5;
	}
	p {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
