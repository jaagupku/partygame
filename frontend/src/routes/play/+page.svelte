<script lang="ts">
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		AVATAR_PRESETS,
		createDefaultPlayerProfile,
		DEFAULT_AVATAR_PRESET_KEY,
		getAvatarPreset,
		normalizePlayerProfile,
		type AvatarSelectionKind
	} from '#lib/avatar-presets.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import CodeInput from '#lib/components/CodeInput.svelte';
	import AvatarCropEditor from '#lib/components/AvatarCropEditor.svelte';
	import { createLocalStorageStore } from '#lib/local-storage-store.js';
	import { messages } from '#lib/i18n.js';
	import { showErrorToast, showSuccessToast } from '#lib/toast-store.js';
	import { onDestroy, onMount } from 'svelte';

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
	let name = $state(storedProfile.name);
	let avatarKind = $state<AvatarSelectionKind>(storedProfile.avatar_kind);
	let avatarPresetKey = $state<string | null>(initialPresetKey);
	let avatarUrl = $state<string | null>(storedProfile.avatar_url);
	let avatarAssetId = $state<string | null>(storedProfile.avatar_asset_id);
	let submitEnabled = $state(false);
	let uploadingAvatar = $state(false);
	let validatingProfile = $state(false);
	let pendingImageUrl = $state<string | null>(null);
	let pendingFileName = $state('avatar.png');
	let cropEditor = $state<AvatarCropEditor | null>(null);
	let avatarPickerOpen = $state(false);

	type StoredPlayerByJoinCode = Record<string, Player>;

	function clearPendingImage() {
		if (pendingImageUrl?.startsWith('blob:')) {
			URL.revokeObjectURL(pendingImageUrl);
		}
		pendingImageUrl = null;
	}

	function setPresetAvatar(key: string) {
		avatarKind = 'preset';
		avatarPresetKey = getAvatarPreset(key)?.key ?? DEFAULT_AVATAR_PRESET_KEY;
		avatarUrl = null;
		avatarAssetId = null;
		clearPendingImage();
	}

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
		const trimmedName = name.trim();
		if (!submitEnabled || uploadingAvatar) {
			return;
		}
		const storedPlayer = getReconnectPlayer(joinCode);

		const res = await fetch('/api/v1/lobby/join', {
			method: 'POST',
			body: JSON.stringify({
				player_name: trimmedName,
				join_code: joinCode,
				player_id: storedPlayer?.id ?? null,
				avatar_kind: avatarKind,
				avatar_preset_key: avatarKind === 'preset' ? avatarPresetKey : null,
				avatar_url: avatarKind === 'custom' ? avatarUrl : null,
				avatar_asset_id: avatarKind === 'custom' ? avatarAssetId : null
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

		$playerProfile = normalizePlayerProfile({
			name: body.player.name,
			avatar_kind: body.player.avatar_kind ?? 'preset',
			avatar_preset_key: body.player.avatar_preset_key ?? DEFAULT_AVATAR_PRESET_KEY,
			avatar_url: body.player.avatar_url ?? null,
			avatar_asset_id: body.player.avatar_asset_id ?? null
		});
		storeJoinedPlayer(body.lobby.join_code, body.player);
		goto(`/play/${body.lobby.join_code}`);
	}

	async function onAvatarFileSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) {
			return;
		}
		clearPendingImage();
		pendingImageUrl = URL.createObjectURL(file);
		pendingFileName = file.name || 'avatar.png';
		input.value = '';
	}

	async function uploadCustomAvatar() {
		if (!cropEditor) {
			return;
		}
		uploadingAvatar = true;
		try {
			const blob = await cropEditor.exportBlob();
			if (!blob) {
				showErrorToast($messages.join.couldNotPrepareAvatar);
				return;
			}
			const response = await fetch(
				`/api/v1/media?kind=image&filename=${encodeURIComponent(pendingFileName.replace(/\.[^.]+$/, '') || 'avatar')}.png`,
				{
					method: 'POST',
					body: blob,
					headers: {
						'Content-Type': 'image/png'
					}
				}
			);
			const asset: MediaAsset | { detail?: string } = await response.json();
			if (!response.ok || !('id' in asset)) {
				showErrorToast(
					(typeof asset === 'object' && asset !== null && 'detail' in asset && asset.detail) ||
						$messages.join.couldNotUploadAvatar
				);
				return;
			}
			avatarKind = 'custom';
			avatarPresetKey = null;
			avatarUrl = asset.public_url;
			avatarAssetId = asset.id;
			avatarPickerOpen = false;
			clearPendingImage();
			showSuccessToast($messages.join.customAvatarReady);
		} catch {
			showErrorToast($messages.join.couldNotUploadAvatar);
		} finally {
			uploadingAvatar = false;
		}
	}

	async function validateStoredAvatar() {
		if (!browser || avatarKind !== 'custom' || !avatarAssetId) {
			return;
		}
		validatingProfile = true;
		try {
			const response = await fetch(`/api/v1/media/${avatarAssetId}/meta`);
			if (!response.ok) {
				setPresetAvatar(DEFAULT_AVATAR_PRESET_KEY);
			}
		} catch {
			setPresetAvatar(DEFAULT_AVATAR_PRESET_KEY);
		} finally {
			validatingProfile = false;
		}
	}

	$effect(() => {
		joinCode = joinCode.slice(0, 5).toUpperCase();
		name = name.slice(0, 32);
		const hasAvatar =
			(avatarKind === 'preset' && !!avatarPresetKey) ||
			(avatarKind === 'custom' && !!avatarUrl && !!avatarAssetId);
		submitEnabled =
			joinCode.length === 5 &&
			name.trim().length > 0 &&
			hasAvatar &&
			!uploadingAvatar &&
			!validatingProfile;
	});

	$effect(() => {
		$playerProfile = normalizePlayerProfile({
			name,
			avatar_kind: avatarKind,
			avatar_preset_key: avatarPresetKey,
			avatar_url: avatarUrl,
			avatar_asset_id: avatarAssetId
		});
	});

	onMount(() => {
		validateStoredAvatar();
	});

	onDestroy(() => {
		clearPendingImage();
	});
</script>

<svelte:head>
	<title>{$messages.join.title} | {$messages.common.appName}</title>
</svelte:head>

<form onsubmit={onSubmit} class="join">
	<button
		type="button"
		class="face"
		aria-expanded={avatarPickerOpen}
		aria-label={$messages.join.changeAvatar}
		onclick={() => (avatarPickerOpen = !avatarPickerOpen)}
	>
		<Avatar
			name={name.trim() || $messages.join.playerFallback}
			{avatarKind}
			{avatarPresetKey}
			{avatarUrl}
			sizeClass="h-[120px] w-[120px]"
		/>
		<span class="pencil">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>
		</span>
	</button>

	{#if avatarPickerOpen}
		<div class="presets">
			{#each AVATAR_PRESETS as preset (preset.key)}
				<button
					type="button"
					class:selected={avatarKind === 'preset' && avatarPresetKey === preset.key}
					aria-label={preset.label}
					aria-pressed={avatarKind === 'preset' && avatarPresetKey === preset.key}
					onclick={() => {
						setPresetAvatar(preset.key);
						avatarPickerOpen = false;
					}}
				>
					<Avatar
						name={name.trim() || preset.label}
						avatarKind="preset"
						avatarPresetKey={preset.key}
						sizeClass="h-16 w-16"
					/>
				</button>
			{/each}
			<label class="photo" title={$messages.join.useCameraPhoto}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
				</svg>
				<input
					class="sr-only"
					type="file"
					accept="image/*"
					capture="user"
					aria-label={$messages.join.useCameraPhoto}
					onchange={onAvatarFileSelected}
				/>
			</label>
		</div>
	{/if}
	{#if pendingImageUrl}
		<div class="crop">
			<AvatarCropEditor bind:this={cropEditor} imageUrl={pendingImageUrl} />
			<button
				type="button"
				class="phone-action"
				disabled={uploadingAvatar}
				onclick={uploadCustomAvatar}
			>
				{uploadingAvatar ? $messages.join.uploading : $messages.join.useThisPhoto}
			</button>
			<button type="button" class="phone-action quiet" onclick={clearPendingImage}>
				{$messages.common.cancel}
			</button>
		</div>
	{/if}

	<input
		bind:value={name}
		class="name"
		type="text"
		autocomplete="nickname"
		maxlength="32"
		title={$messages.join.name}
		aria-label={$messages.join.name}
		placeholder={$messages.join.namePlaceholder}
	/>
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
	.face {
		position: relative;
		align-self: center;
		border-radius: 50%;
	}
	.pencil {
		position: absolute;
		right: -4px;
		bottom: -4px;
		display: grid;
		width: 36px;
		height: 36px;
		border: 3px solid var(--party-bg-a);
		border-radius: 50%;
		background: var(--party-ink);
		color: var(--party-bg-a);
		place-items: center;
	}
	svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(4, 64px);
		justify-content: space-between;
		gap: 14px;
	}
	.presets button,
	.photo {
		width: 64px;
		height: 64px;
		border-radius: 50%;
	}
	.presets .selected {
		box-shadow:
			0 0 0 3px var(--party-bg-a),
			0 0 0 6px var(--party-primary-ink);
	}
	.photo {
		display: grid;
		background: var(--party-surface);
		cursor: pointer;
		place-items: center;
	}
	.photo:focus-within {
		outline: 3px solid var(--party-primary-ink);
	}
	.photo svg {
		width: 28px;
		height: 28px;
		stroke-width: 2;
	}
	.crop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
	}
	.name {
		width: 100%;
		height: 60px;
		border: 2px solid var(--party-border);
		border-radius: 16px;
		background: var(--party-surface);
		font-size: 20px;
		font-weight: 600;
		outline: none;
		padding: 0 18px;
	}
	.name:focus {
		border-color: var(--party-primary-ink);
	}
	.name::placeholder {
		color: var(--party-subtle);
		opacity: 0.8;
	}
</style>
