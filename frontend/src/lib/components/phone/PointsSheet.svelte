<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { locale, messages } from '#lib/i18n.js';

	let {
		players,
		canScoreAgain,
		onclose,
		onadd,
		onscoreagain
	}: {
		players: Player[];
		canScoreAgain: boolean;
		onclose: () => void;
		onadd: (playerId: string, points: number) => void;
		onscoreagain: () => void;
	} = $props();

	let step = $state(100);
	const amount = $derived(Math.min(500, Math.max(1, Math.round(step || 0))));
	const show = (dialog: HTMLDialogElement) => dialog.showModal();
</script>

<dialog use:show {onclose} aria-label={$messages.hostPhone.points}>
	<header>
		<input
			type="number"
			min="1"
			max="500"
			bind:value={step}
			aria-label={$messages.hostPhone.step}
		/>
		<form method="dialog">
			<button class="close" aria-label={$messages.common.close}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
			</button>
		</form>
	</header>
	<ul>
		{#each players as player (player.id)}
			<li>
				<Avatar
					name={player.name}
					avatarKind={player.avatar_kind}
					avatarPresetKey={player.avatar_preset_key}
					avatarUrl={player.avatar_url}
					sizeClass="h-10 w-10"
				/>
				<span>{player.name}<b>{player.score.toLocaleString($locale)}</b></span>
				<button
					type="button"
					aria-label={$messages.hostPhone.takeFrom(String(amount), player.name)}
					onclick={() => onadd(player.id, -amount)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
				</button>
				<button
					type="button"
					aria-label={$messages.hostPhone.addTo(String(amount), player.name)}
					onclick={() => onadd(player.id, amount)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
				</button>
			</li>
		{/each}
	</ul>
	{#if canScoreAgain}
		<button type="button" class="phone-action quiet" onclick={onscoreagain}>
			{$messages.hostPhone.scoreAgain}
		</button>
	{/if}
</dialog>

<style>
	dialog {
		width: 100%;
		max-width: 30rem;
		max-height: 85dvh;
		flex-direction: column;
		gap: 14px;
		border-radius: 28px 28px 0 0;
		background: var(--party-bg-a);
		color: var(--party-ink);
		margin: auto auto 0;
		padding: 18px;
	}
	dialog[open] {
		display: flex;
	}
	dialog::backdrop {
		background: var(--party-scrim);
	}
	header,
	li {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	header {
		justify-content: space-between;
	}
	input {
		width: 130px;
		height: 56px;
		border: 2px solid var(--party-border);
		border-radius: 16px;
		background: var(--party-surface);
		font-family: var(--font-display);
		font-size: 24px;
		font-weight: 700;
		padding: 0 16px;
	}
	ul {
		display: flex;
		min-height: 0;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
	}
	li {
		flex-shrink: 0;
		border-radius: 18px;
		background: var(--party-surface);
		padding: 8px 10px 8px 12px;
	}
	span {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		font-size: 17px;
		font-weight: 600;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	b {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
	}
	li button,
	.close {
		display: grid;
		width: 48px;
		height: 48px;
		flex-shrink: 0;
		border-radius: 14px;
		background: var(--party-muted-control);
		place-items: center;
	}
	svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.8;
		stroke-linecap: round;
	}
</style>
