<script lang="ts">
	import { untrack } from 'svelte';
	import {
		createDefaultPlayerProfile,
		playerToProfile,
		type LocalPlayerProfile
	} from '#lib/avatar-presets.js';
	import ProfileFields from '#lib/components/ProfileFields.svelte';
	import { messages } from '#lib/i18n.js';
	import { createLocalStorageStore } from '#lib/local-storage-store.js';
	import { showErrorToast } from '#lib/toast-store.js';

	/** Changes the player's name and picture before the game starts. */
	let { player, onclose }: { player: Player; onclose: () => void } = $props();

	const remembered = createLocalStorageStore('playerProfile', createDefaultPlayerProfile());
	// Lobby updates keep arriving; they must not undo what is being typed.
	let profile = $state<LocalPlayerProfile>(untrack(() => playerToProfile(player)));
	let cropping = $state(false);
	let saving = $state(false);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (saving || cropping || !profile.name.trim()) return;
		saving = true;
		try {
			const response = await fetch(`/api/v1/lobby/${player.game_id}/players/${player.id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(profile)
			});
			if (!response.ok) throw new Error('Profile not saved');
			$remembered = playerToProfile(await response.json());
			onclose();
		} catch {
			showErrorToast($messages.phone.couldNotSaveProfile);
		} finally {
			saving = false;
		}
	}
</script>

<form onsubmit={save}>
	<ProfileFields bind:profile bind:cropping pickerOpen />
	{#if !cropping}
		<div class="actions">
			<button type="button" class="phone-action quiet" onclick={onclose}>
				{$messages.common.cancel}
			</button>
			<button type="submit" class="phone-action" disabled={saving || !profile.name.trim()}>
				{$messages.common.save}
			</button>
		</div>
	{/if}
</form>

<style>
	form {
		display: flex;
		width: 100%;
		max-width: 26rem;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 20px;
		overflow-y: auto;
		margin-inline: auto;
		/* Room for the focus and selection rings inside the scroller. */
		padding: 24px 6px 6px;
	}
	.actions {
		display: grid;
		flex-shrink: 0;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
</style>
