<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import type { WaitingAction } from '#lib/waiting-players.js';
	import PlayerFace from './PlayerFace.svelte';

	let {
		players,
		done,
		waiting = [],
		action,
		names = false,
		size = 64
	}: {
		players: Player[];
		done: string[];
		/** Connected players the game is still waiting for. */
		waiting?: Player[];
		action?: WaitingAction;
		names?: boolean;
		size?: number;
	} = $props();
	const waitingIds = $derived(new Set(waiting.map((player) => player.id)));
</script>

<ul class="faces" class:names>
	{#each players as player (player.id)}
		{@const ready = done.includes(player.id)}
		{@const pending = !ready && action && waitingIds.has(player.id)}
		<li
			data-player-id={player.id}
			data-waiting={pending ? action : undefined}
			aria-label={pending ? $messages.gameplay.waitingActions[action!](player.name) : player.name}
		>
			<PlayerFace {player} {size} done={ready} dim={!ready} />
			{#if names}<span class="name" class:ready>{player.name}</span>{/if}
		</li>
	{/each}
</ul>

<style>
	.faces {
		display: flex;
		min-width: 0;
		gap: 16px;
	}
	.names {
		gap: 24px;
	}
	li {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 12px;
	}
	.name {
		overflow: hidden;
		max-width: 170px;
		color: var(--party-subtle);
		font-size: 26px;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ready {
		color: inherit;
	}
</style>
