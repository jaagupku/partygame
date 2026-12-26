<script lang="ts">
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		AVATAR_PRESETS,
		createDefaultPlayerProfile,
		DEFAULT_AVATAR_PRESET_KEY,
		normalizePlayerProfile,
		playerToProfile,
		presetProfile,
		type LocalPlayerProfile
	} from '#lib/avatar-presets.js';
	import CodeInput from '#lib/components/CodeInput.svelte';
	import ProfileFields from '#lib/components/ProfileFields.svelte';
	import { createLocalStorageStore } from '#lib/local-storage-store.js';
	import { messages } from '#lib/i18n.js';
	import { showErrorToast } from '#lib/toast-store.js';
	import { onMount } from 'svelte';

	function randomPresetKey() {
		return (
			AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)]?.key ??
			DEFAULT_AVATAR_PRESET_KEY
		);
	}

	const playerProfile = createLocalStorageStore('playerProfile', createDefaultPlayerProfile());
	const storedProfile = normalizePlayerProfile($playerProfile);
	const storedPresetKey = storedProfile.avatar_preset_key ?? DEFAULT_AVATAR_PRESET_KEY;
	const initialPresetKey =
		storedProfile.name.trim() || storedProfile.avatar_kind === 'custom'
			? storedPresetKey
			: randomPresetKey();

	const initialJoinCode =
		page.url.searchParams.get('join_code') ?? page.url.searchParams.get('code') ?? '';

	let joinCode = $state(initialJoinCode.slice(0, 5).toUpperCase());
	let profile = $state<LocalPlayerProfile>({
		...storedProfile,
		avatar_preset_key: initialPresetKey
	});
	let submitEnabled = $state(false);
	let uploading = $state(false);
	let validatingProfile = $state(false);

	type StoredPlayerByJoinCode = Record<string, Player>;

	function getStoredPlayersByJoinCode() {
		if (!browser) {
			return {};
		}
		try {
			return JSON.parse(
				localStorage.getItem('playerDataByJoinCode') ?? '{}'
			) as StoredPlayerByJoinCode;
		} catch {
			return {};
		}
	}

	function getReconnectPlayer(joinCodeValue: string) {
		const normalizedJoinCode = joinCodeValue.toUpperCase();
		const storedPlayers = getStoredPlayersByJoinCode();
		return storedPlayers[normalizedJoinCode] ?? null;
	}

	function storeJoinedPlayer(joinCodeValue: string, player: Player) {
		if (!browser) {
			return;
		}
		const normalizedJoinCode = joinCodeValue.toUpperCase();
		const storedPlayers = getStoredPlayersByJoinCode();
		storedPlayers[normalizedJoinCode] = player;
		localStorage.setItem('playerDataByJoinCode', JSON.stringify(storedPlayers));
		localStorage.setItem('playerData', JSON.stringify(player));
	}

	async function onSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (!submitEnabled || uploading) {
			return;
		}
		const storedPlayer = getReconnectPlayer(joinCode);

		const res = await fetch('/api/v1/lobby/join', {
			method: 'POST',
			body: JSON.stringify({
				player_name: profile.name.trim(),
				join_code: joinCode,
				player_id: storedPlayer?.id ?? null,
				avatar_kind: profile.avatar_kind,
				avatar_preset_key: profile.avatar_kind === 'preset' ? profile.avatar_preset_key : null,
				avatar_url: profile.avatar_kind === 'custom' ? profile.avatar_url : null,
				avatar_asset_id: profile.avatar_kind === 'custom' ? profile.avatar_asset_id : null
			}),
			headers: {
				'Content-Type': 'application/json'
			}
		});
		const body: ConnectedToLobby = await res.json();
		if (!res.ok) {
			showErrorToast(
				typeof body === 'object' && body !== null && 'detail' in body
					? String(body.detail)
					: $messages.join.couldNotJoinGame
			);
			return;
		}

		$playerProfile = playerToProfile(body.player);
		storeJoinedPlayer(body.lobby.join_code, body.player);
		goto(`/play/${body.lobby.join_code}`);
	}

	async function validateStoredAvatar() {
		if (!browser || profile.avatar_kind !== 'custom' || !profile.avatar_asset_id) {
			return;
		}
		validatingProfile = true;
		try {
			const response = await fetch(`/api/v1/media/${profile.avatar_asset_id}/meta`);
			if (!response.ok) {
				profile = presetProfile(profile.name, DEFAULT_AVATAR_PRESET_KEY);
			}
		} catch {
			profile = presetProfile(profile.name, DEFAULT_AVATAR_PRESET_KEY);
		} finally {
			validatingProfile = false;
		}
	}

	$effect(() => {
		joinCode = joinCode.slice(0, 5).toUpperCase();
		profile.name = profile.name.slice(0, 32);
		const hasAvatar =
			(profile.avatar_kind === 'preset' && !!profile.avatar_preset_key) ||
			(profile.avatar_kind === 'custom' && !!profile.avatar_url && !!profile.avatar_asset_id);
		submitEnabled =
			joinCode.length === 5 &&
			profile.name.trim().length > 0 &&
			hasAvatar &&
			!uploading &&
			!validatingProfile;
	});

	$effect(() => {
		$playerProfile = normalizePlayerProfile(profile);
	});

	onMount(() => {
		validateStoredAvatar();
	});
</script>

<svelte:head>
	<title>{$messages.join.title} | {$messages.common.appName}</title>
</svelte:head>

<form onsubmit={onSubmit} class="join">
	<ProfileFields bind:profile bind:uploading />
	<CodeInput bind:value={joinCode} />
	<button disabled={!submitEnabled} type="submit" class="phone-action">
		{$messages.join.joinAction}
	</button>
</form>

<style>
	.join {
		display: flex;
		width: 100%;
		max-width: 26rem;
		flex-direction: column;
		gap: 20px;
		margin-inline: auto;
		padding-top: 24px;
	}
</style>
