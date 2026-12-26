<script lang="ts">
	import { onDestroy } from 'svelte';
	import { AVATAR_PRESETS, presetProfile, type LocalPlayerProfile } from '#lib/avatar-presets.js';
	import { messages } from '#lib/i18n.js';
	import { showErrorToast, showSuccessToast } from '#lib/toast-store.js';
	import Avatar from './Avatar.svelte';
	import AvatarCropEditor from './AvatarCropEditor.svelte';
	import PencilBadge from './PencilBadge.svelte';

	/** A player's picture and name, for joining and for changing them in the lobby. */
	let {
		profile = $bindable(),
		uploading = $bindable(false),
		cropping = $bindable(false),
		pickerOpen = false
	}: {
		profile: LocalPlayerProfile;
		uploading?: boolean;
		/** A chosen photo still waits to be used or cancelled. */
		cropping?: boolean;
		/** Start with the pictures showing. */
		pickerOpen?: boolean;
	} = $props();

	let pendingImageUrl = $state<string | null>(null);
	let pendingFileName = 'avatar.png';
	let cropEditor = $state<AvatarCropEditor | null>(null);

	function setPendingImage(url: string | null) {
		if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
		pendingImageUrl = url;
		cropping = url !== null;
	}

	function pickPreset(key: string) {
		profile = presetProfile(profile.name, key);
		setPendingImage(null);
		pickerOpen = false;
	}

	function onFileSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		setPendingImage(URL.createObjectURL(file));
		pendingFileName = file.name || 'avatar.png';
		input.value = '';
	}

	async function uploadPhoto() {
		if (!cropEditor) return;
		uploading = true;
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
				showErrorToast(('detail' in asset && asset.detail) || $messages.join.couldNotUploadAvatar);
				return;
			}
			profile = {
				name: profile.name,
				avatar_kind: 'custom',
				avatar_preset_key: null,
				avatar_url: asset.public_url,
				avatar_asset_id: asset.id
			};
			setPendingImage(null);
			pickerOpen = false;
			showSuccessToast($messages.join.customAvatarReady);
		} catch {
			showErrorToast($messages.join.couldNotUploadAvatar);
		} finally {
			uploading = false;
		}
	}

	onDestroy(() => {
		if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
	});
</script>

<button
	type="button"
	class="face"
	aria-expanded={pickerOpen}
	aria-label={$messages.join.changeAvatar}
	onclick={() => (pickerOpen = !pickerOpen)}
>
	<Avatar
		name={profile.name.trim() || $messages.join.playerFallback}
		avatarKind={profile.avatar_kind}
		avatarPresetKey={profile.avatar_preset_key}
		avatarUrl={profile.avatar_url}
		sizeClass="h-[120px] w-[120px]"
	/>
	<PencilBadge />
</button>

{#if pickerOpen && !pendingImageUrl}
	<div class="presets">
		{#each AVATAR_PRESETS as preset (preset.key)}
			{@const selected =
				profile.avatar_kind === 'preset' && profile.avatar_preset_key === preset.key}
			<button
				type="button"
				class:selected
				aria-label={preset.label}
				aria-pressed={selected}
				onclick={() => pickPreset(preset.key)}
			>
				<Avatar
					name={profile.name.trim() || preset.label}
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
				onchange={onFileSelected}
			/>
		</label>
	</div>
{/if}
{#if pendingImageUrl}
	<div class="crop">
		<AvatarCropEditor bind:this={cropEditor} imageUrl={pendingImageUrl} />
		<button type="button" class="phone-action" disabled={uploading} onclick={uploadPhoto}>
			{uploading ? $messages.join.uploading : $messages.join.useThisPhoto}
		</button>
		<button type="button" class="phone-action quiet" onclick={() => setPendingImage(null)}>
			{$messages.common.cancel}
		</button>
	</div>
{/if}

<input
	bind:value={profile.name}
	class="name"
	type="text"
	autocomplete="nickname"
	maxlength="32"
	title={$messages.join.name}
	aria-label={$messages.join.name}
	placeholder={$messages.join.namePlaceholder}
/>

<style>
	.face {
		position: relative;
		flex-shrink: 0;
		align-self: center;
		border-radius: 50%;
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
	svg {
		width: 28px;
		height: 28px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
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
		flex-shrink: 0;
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
