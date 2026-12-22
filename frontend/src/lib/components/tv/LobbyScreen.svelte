<script lang="ts">
	import type { Snippet } from 'svelte';
	import { flip } from 'svelte/animate';
	import { messages } from '#lib/i18n.js';
	import AppMark from '#lib/components/AppMark.svelte';
	import PlayerFace from './PlayerFace.svelte';

	let {
		title,
		joinCode,
		joinUrl = '',
		qr = '',
		players,
		hostEnabled,
		starter,
		onpick,
		audio
	}: {
		title: string;
		joinCode: string;
		joinUrl?: string;
		qr?: string;
		players: Player[];
		hostEnabled: boolean;
		/** Hostless games: the player who can start. */
		starter?: Player;
		/** Set when a click on a player makes them the host. */
		onpick?: (playerId: string) => void;
		audio?: Snippet;
	} = $props();

	const count = $derived(players.length);
	const grid = $derived(
		count <= 6
			? { columns: 3, height: 280, face: 144, font: 36 }
			: count <= 12
				? { columns: 4, height: 190, face: 96, font: 28 }
				: { columns: 6, height: 150, face: 72, font: 24 }
	);
	const waiting = $derived(
		hostEnabled ? $messages.tv.hostStarts : starter ? $messages.tv.playerStarts(starter.name) : ''
	);
</script>

<div class="lobby">
	<header>
		<div class="brand">
			<AppMark size={56} />
			<p>{$messages.common.appName}</p>
		</div>
		<p class="game">{title}</p>
	</header>
	<div class="columns">
		<section class="join">
			<h1>{$messages.tv.join}</h1>
			<p class="url">{$messages.tv.goTo} <b>{joinUrl}</b></p>
			<div class="code" aria-label={`${$messages.hostView.joinCode}: ${joinCode}`} role="img">
				{#each joinCode.split('') as letter, i (i)}<span>{letter}</span>{/each}
			</div>
			<div class="scan">
				{#if qr}
					<img src={qr} alt={$messages.hostView.joinQrAlt} width="328" height="328" />
					<p>{$messages.tv.orScan}</p>
				{/if}
			</div>
		</section>
		<section class="room">
			<h2>{$messages.tv.players} <span>{count}</span></h2>
			<ul style:grid-template-columns={`repeat(${grid.columns}, minmax(0, 1fr))`}>
				{#each players as player (player.id)}
					<li animate:flip={{ duration: 250 }}>
						<button
							type="button"
							class="player"
							class:host={player.isHost}
							class:away={player.status === 'disconnected'}
							style:height={`${grid.height}px`}
							disabled={!onpick}
							onclick={() => onpick?.(player.id)}
							aria-label={`${player.name}${player.isHost ? `, ${$messages.common.host}` : ''}${player.status === 'disconnected' ? `, ${$messages.common.disconnected}` : ''}`}
						>
							<PlayerFace {player} size={grid.face} />
							<span class="name" style:font-size={`${grid.font}px`}>{player.name}</span>
							{#if player.isHost}<span class="badge">{$messages.common.host}</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			<div class="foot">
				<p>{waiting}</p>
				{@render audio?.()}
			</div>
		</section>
	</div>
</div>

<style>
	.lobby {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 40px;
		padding: 40px 64px;
	}
	header,
	.brand {
		display: flex;
		align-items: center;
	}
	header {
		height: 64px;
		flex-shrink: 0;
		justify-content: space-between;
		gap: 40px;
	}
	.brand {
		gap: 20px;
		font-family: var(--font-display);
		font-size: 36px;
		font-weight: 700;
	}
	.game {
		overflow: hidden;
		color: var(--party-subtle);
		font-size: 32px;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.columns {
		display: flex;
		min-height: 0;
		flex: 1;
		gap: 88px;
	}
	.join {
		display: flex;
		width: 820px;
		flex-shrink: 0;
		flex-direction: column;
		gap: 28px;
	}
	h1 {
		font-size: 66px;
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.url {
		overflow: hidden;
		color: var(--party-subtle);
		font-size: 36px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.url b {
		color: var(--party-ink);
		font-weight: 600;
	}
	.code {
		display: flex;
		gap: 16px;
	}
	.code span {
		display: grid;
		width: 150px;
		height: 200px;
		border: 3px solid var(--party-border);
		border-radius: 28px;
		background: var(--party-surface);
		font-family: var(--font-display);
		font-size: 144px;
		font-weight: 700;
		line-height: 1;
		place-items: center;
	}
	.scan {
		display: flex;
		margin-top: auto;
		align-items: center;
		gap: 36px;
		font-size: 40px;
		font-weight: 600;
	}
	.scan img {
		border-radius: 28px;
		background: var(--party-paper);
		padding: 20px;
	}
	.room {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 32px;
	}
	h2 {
		display: flex;
		justify-content: space-between;
		font-size: 48px;
		font-weight: 700;
		line-height: 1.1;
	}
	h2 span {
		color: var(--party-primary-ink);
	}
	ul {
		display: grid;
		gap: 24px;
	}
	li {
		min-width: 0;
		animation: player-in 320ms cubic-bezier(0.2, 0.9, 0.2, 1.2) both;
	}
	.player {
		position: relative;
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 14px;
		border: 3px solid transparent;
		border-radius: 28px;
		background: var(--party-surface);
		padding: 0 16px;
	}
	.player:disabled {
		cursor: default;
	}
	.player:enabled:hover,
	.player:focus-visible,
	.host {
		border-color: var(--party-primary-ink);
		outline: none;
	}
	.away {
		opacity: 0.45;
	}
	.name {
		max-width: 100%;
		overflow: hidden;
		font-family: var(--font-body);
		font-weight: 600;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.badge {
		position: absolute;
		top: 12px;
		right: 12px;
		border-radius: 999px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		padding: 2px 14px;
		font-size: 22px;
		font-weight: 700;
	}
	.foot {
		display: flex;
		margin-top: auto;
		align-items: flex-end;
		justify-content: space-between;
		gap: 32px;
		color: var(--party-subtle);
		font-size: 32px;
		font-weight: 600;
	}
	@keyframes player-in {
		from {
			opacity: 0;
			transform: scale(0.8);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none;
		}
	}
</style>
