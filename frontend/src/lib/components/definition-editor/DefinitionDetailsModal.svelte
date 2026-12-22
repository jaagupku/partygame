<script lang="ts">
	import 'iconify-icon';
	import { messages } from '#lib/i18n.js';
	import {
		THEME_PALETTES,
		normalizeDefinitionTheme,
		resolveThemeMode,
		type DefinitionTheme,
		type ThemePaletteId
	} from '#lib/theme.js';
	import EditorDialog from './EditorDialog.svelte';
	import Segmented from './Segmented.svelte';

	type Details = {
		description: string;
		visibility: DefinitionVisibility;
		theme: DefinitionTheme;
		id: string;
	};

	let {
		details,
		isNewDefinition,
		onClose,
		onSave
	}: {
		details: Details;
		/** The ID is part of the address and cannot change after the first save. */
		isNewDefinition: boolean;
		onClose: () => void;
		onSave: (details: Details) => void;
	} = $props();

	// The dialog edits copies; closing it leaves the game as it was.
	// svelte-ignore state_referenced_locally
	let draft = $state({ ...details, theme: normalizeDefinitionTheme(details.theme) });

	const COLOURS = ['background', 'surface', 'ink', 'primary', 'accent'] as const;
	const colourLabels = $derived({
		background: $messages.theme.background,
		surface: $messages.theme.surface,
		ink: $messages.theme.text,
		primary: $messages.theme.primary,
		accent: $messages.theme.accent
	});
	const palettes = Object.entries(THEME_PALETTES) as [
		ThemePaletteId,
		(typeof THEME_PALETTES)[ThemePaletteId]
	][];
	const mode = $derived(resolveThemeMode(draft.theme.mode));
	const palette = $derived(THEME_PALETTES[draft.theme.palette ?? 'party'] ?? THEME_PALETTES.party);

	function colourOf(key: (typeof COLOURS)[number]) {
		const colour = draft.theme[key] ?? palette[mode][key];
		// A colour field only takes hex; some card colours are see-through.
		if (colour.startsWith('#')) return colour;
		return THEME_PALETTES.party[mode][key];
	}
</script>

<EditorDialog title={$messages.editor.gameDetails} width={580} onclose={onClose}>
	<label class="ed-field">
		<span class="ed-label">{$messages.editor.description}</span>
		<textarea class="ed-input" rows="2" data-autofocus bind:value={draft.description}></textarea>
	</label>
	<div class="ed-field">
		<span class="ed-label">{$messages.editor.whoCanSee}</span>
		<div class="row">
			<Segmented
				label={$messages.editor.whoCanSee}
				value={draft.visibility}
				options={[
					{
						value: 'private',
						label: $messages.editor.onlyMe,
						icon: 'fluent:lock-closed-16-regular'
					},
					{
						value: 'login_required',
						label: $messages.editor.loggedInUsers,
						icon: 'fluent:person-16-regular'
					},
					{ value: 'public', label: $messages.editor.everyone, icon: 'fluent:globe-16-regular' }
				]}
				onselect={(visibility) => (draft.visibility = visibility)}
			/>
		</div>
	</div>
	<div class="ed-field">
		<span class="ed-label">{$messages.editor.mode}</span>
		<div class="row">
			<Segmented
				label={$messages.editor.mode}
				value={draft.theme.mode ?? 'system'}
				options={[
					{ value: 'dark', label: $messages.theme.dark },
					{ value: 'light', label: $messages.theme.light },
					{ value: 'system', label: $messages.editor.device }
				]}
				onselect={(next) => (draft.theme.mode = next)}
			/>
		</div>
	</div>
	<div class="ed-field" role="group" aria-label={$messages.editor.theme}>
		<span class="ed-label">{$messages.editor.theme}</span>
		<div class="palettes">
			{#each palettes as [id, option] (id)}
				<button
					type="button"
					aria-pressed={draft.theme.palette === id}
					onclick={() => (draft.theme.palette = id)}
				>
					<span class="swatches" aria-hidden="true">
						{#each [option[mode].background, option[mode].surface, option[mode].primary, option[mode].accent] as colour, index (index)}
							<i style:background={colour}></i>
						{/each}
					</span>
					{option.label}
				</button>
			{/each}
		</div>
	</div>
	<div class="ed-field" role="group" aria-label={$messages.editor.ownColours}>
		<div class="with-reset">
			<span class="ed-label">{$messages.editor.ownColours}</span>
			<button
				class="ed-btn ghost small"
				type="button"
				onclick={() => {
					draft.theme = normalizeDefinitionTheme({
						mode: draft.theme.mode,
						palette: draft.theme.palette
					});
				}}
			>
				<iconify-icon icon="fluent:arrow-counterclockwise-16-filled"></iconify-icon>
				{$messages.editor.reset}
			</button>
		</div>
		<div class="colours">
			{#each COLOURS as key (key)}
				<label>
					<input
						type="color"
						value={colourOf(key)}
						oninput={(event) => (draft.theme[key] = event.currentTarget.value)}
					/>
					<span class="ed-label">{colourLabels[key]}</span>
				</label>
			{/each}
		</div>
	</div>
	<label class="ed-field">
		<span class="ed-label">{$messages.editor.gameId}</span>
		<input
			class="ed-input"
			bind:value={draft.id}
			readonly={!isNewDefinition}
			placeholder={$messages.editor.automatic}
		/>
	</label>
	{#snippet footer()}
		<button type="button" class="ed-btn ghost" onclick={onClose}>{$messages.common.cancel}</button>
		<button type="button" class="ed-btn fill" onclick={() => onSave($state.snapshot(draft))}>
			{$messages.editor.done}
		</button>
	{/snippet}
</EditorDialog>

<style>
	.row {
		display: flex;
	}
	.palettes {
		display: grid;
		gap: 8px;
		grid-template-columns: repeat(4, 1fr);
	}
	.palettes button {
		display: grid;
		gap: 6px;
		border: 2px solid var(--ed-edge);
		border-radius: 10px;
		font-weight: 600;
		padding: 7px;
	}
	.palettes button[aria-pressed='true'] {
		border-color: var(--party-primary-ink);
	}
	.swatches {
		display: flex;
		height: 16px;
		overflow: hidden;
		border-radius: 4px;
	}
	i {
		flex: 1;
	}
	.with-reset {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.colours {
		display: grid;
		gap: 8px;
		grid-template-columns: repeat(5, 1fr);
	}
	.colours label {
		display: grid;
		gap: 4px;
	}
	.colours input {
		width: 100%;
		height: 32px;
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
		cursor: pointer;
		padding: 3px;
	}
	input[readonly] {
		color: var(--party-subtle);
	}
	@media (max-width: 480px) {
		.palettes {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
