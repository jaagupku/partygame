<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { messages } from '#lib/i18n.js';
	import PhoneMessage from './PhoneMessage.svelte';

	let {
		open,
		mine,
		other,
		lockedOut,
		disabled,
		onbuzz
	}: {
		open: boolean;
		/** This player buzzed first. */
		mine: boolean;
		/** Someone else is answering. */
		other?: Player;
		lockedOut: boolean;
		disabled: boolean;
		onbuzz: () => void;
	} = $props();
</script>

{#if mine}
	<PhoneMessage>
		<div class="disc first">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
		</div>
		<h1 class="big">{$messages.phone.youreFirst}</h1>
		<p>{$messages.phone.sayAnswer}</p>
	</PhoneMessage>
{:else if other}
	<PhoneMessage>
		<div class="disc off">
			<Avatar
				name={other.name}
				avatarKind={other.avatar_kind}
				avatarPresetKey={other.avatar_preset_key}
				avatarUrl={other.avatar_url}
				sizeClass="h-[54%] w-[54%]"
			/>
		</div>
		<h1>{$messages.phone.isAnswering(other.name)}</h1>
	</PhoneMessage>
{:else if lockedOut}
	<PhoneMessage>
		<div class="disc off">
			<svg class="lock" viewBox="0 0 24 24" aria-hidden="true">
				<rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
			</svg>
		</div>
		<h1>{$messages.phone.lockedOut}</h1>
	</PhoneMessage>
{:else}
	<PhoneMessage>
		<button
			type="button"
			class="disc buzz"
			class:off={!open}
			disabled={disabled || !open}
			onpointerdown={onbuzz}
			onclick={onbuzz}
		>
			{$messages.phone.buzz}
		</button>
	</PhoneMessage>
{/if}

<style>
	.disc {
		display: grid;
		width: min(280px, 100%, 46dvh);
		aspect-ratio: 1;
		border-radius: 50%;
		place-items: center;
	}
	.buzz {
		margin-bottom: 14px;
		background: var(--party-buzzer);
		box-shadow:
			0 14px 0 var(--party-buzzer-edge),
			0 24px 60px color-mix(in srgb, var(--party-buzzer) 35%, transparent);
		color: var(--party-tile-ink);
		font-size: min(56px, 8dvh);
		font-weight: 700;
		letter-spacing: 0.04em;
		touch-action: manipulation;
		transition:
			transform 80ms ease,
			box-shadow 80ms ease;
	}
	.buzz:active:enabled {
		box-shadow: 0 4px 0 var(--party-buzzer-edge);
		transform: translateY(10px);
	}
	.off {
		background: var(--party-muted-control);
		box-shadow: 0 14px 0 var(--party-border);
		color: var(--party-subtle);
	}
	.first {
		background: var(--party-primary);
		box-shadow: 0 0 0 14px color-mix(in srgb, var(--party-primary) 22%, transparent);
	}
	.first svg {
		width: 43%;
		fill: none;
		stroke: var(--party-on-primary);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.lock {
		width: 40%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	h1 {
		margin-top: 14px;
		font-size: 32px;
		font-weight: 700;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.big {
		font-size: 40px;
	}
	p {
		color: var(--party-subtle);
		font-size: 20px;
		font-weight: 600;
	}
</style>
