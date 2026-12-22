<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import PhoneMessage from '#lib/components/phone/PhoneMessage.svelte';
	import { messages } from '#lib/i18n.js';
	import CelebrationBackground from './CelebrationBackground.svelte';

	let { endGame, playerId, player }: { endGame: EndGameState; playerId: string; player?: Player } =
		$props();

	const place = $derived(
		endGame.final_standings.find((entry) => entry.player_id === playerId)?.place
	);
	/** The TV counts down from third place; the phone must not give the winner away. */
	const known = $derived(
		place === undefined ||
			place > 3 ||
			!['third_place', 'second_place'].includes(endGame.sequence_stage) ||
			(place === 3 && endGame.sequence_stage !== 'intro') ||
			(place === 2 && endGame.sequence_stage === 'second_place')
	);
</script>

{#if place === undefined}
	<PhoneMessage title={$messages.phone.gameOver} />
{:else if !known}
	<PhoneMessage mark="tv" title={$messages.phone.lookAtTv} />
{:else}
	{#if place === 1}
		<div class="confetti" aria-hidden="true"><CelebrationBackground stage="first_place" /></div>
	{/if}
	<PhoneMessage>
		{#if player}
			<span class="face" class:winner={place === 1}>
				<Avatar
					name={player.name}
					avatarKind={player.avatar_kind}
					avatarPresetKey={player.avatar_preset_key}
					avatarUrl={player.avatar_url}
					sizeClass="h-[168px] w-[168px]"
				/>
			</span>
		{/if}
		{#if place === 1}
			<h1>{$messages.phone.youWon}</h1>
		{:else}
			<h1 class="place">{$messages.phone.place(place)}</h1>
		{/if}
	</PhoneMessage>
{/if}

<style>
	.confetti {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.face {
		position: relative;
		border-radius: 50%;
	}
	.winner {
		box-shadow:
			0 0 0 5px var(--party-bg-a),
			0 0 0 10px var(--party-primary-ink);
	}
	h1 {
		position: relative;
		margin-top: 14px;
		color: var(--party-primary-ink);
		font-size: 56px;
		font-weight: 700;
		line-height: 1.05;
	}
	.place {
		color: var(--party-ink);
		font-size: 84px;
	}
</style>
