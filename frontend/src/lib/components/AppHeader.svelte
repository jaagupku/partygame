<script lang="ts">
	import { goto } from '$app/navigation';
	import { currentUser, logout } from '#lib/auth-store.js';
	import { locale, locales, messages } from '#lib/i18n.js';
	import AppMark from './AppMark.svelte';
	import Avatar from './Avatar.svelte';
	import ThemeModeToggle from './ThemeModeToggle.svelte';

	async function handleLogout() {
		await logout();
		goto('/');
	}
</script>

<header>
	<a class="home" href="/" aria-label={$messages.common.home}>
		<AppMark size={36} />
		<span>{$messages.common.appName}</span>
	</a>
	<ThemeModeToggle />
	<label class="language">
		<span class="sr-only">{$messages.common.language}</span>
		<select bind:value={$locale} aria-label={$messages.common.language}>
			{#each locales as option (option.code)}
				<option value={option.code} aria-label={option.label}>{option.code.toUpperCase()}</option>
			{/each}
		</select>
	</label>
	{#if $currentUser}
		<button class="user" type="button" popovertarget="account-menu">
			<Avatar name={$currentUser.display_name} sizeClass="h-10 w-10" />
			<span>{$currentUser.display_name}</span>
		</button>
		<div id="account-menu" popover="auto" class="menu">
			{#if $currentUser.role === 'admin'}
				<a href="/admin/stats">{$messages.common.adminStats}</a>
			{/if}
			<button type="button" onclick={handleLogout}>{$messages.auth.logout}</button>
		</div>
	{:else}
		<a class="login" href="/login">{$messages.auth.login}</a>
	{/if}
</header>

<style>
	header {
		display: flex;
		min-height: 48px;
		align-items: center;
		gap: 12px;
	}
	.home {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 10px;
		margin-right: auto;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 700;
	}
	select {
		height: 44px;
		appearance: none;
		background: transparent;
		color: var(--party-subtle);
		cursor: pointer;
		font-size: 15px;
		font-weight: 600;
		padding: 0 8px;
	}
	option {
		background: var(--party-surface);
		color: var(--party-ink);
	}
	.login {
		border: 1px solid var(--party-border);
		border-radius: 999px;
		font-weight: 600;
		padding: 9px 18px;
		white-space: nowrap;
	}
	.user {
		display: flex;
		align-items: center;
		gap: 10px;
		anchor-name: --account;
		font-family: var(--font-body);
		font-weight: 600;
	}
	.user span {
		max-width: 12rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.menu {
		position: fixed;
		inset: 72px 16px auto auto;
		min-width: 180px;
		border: 1px solid var(--party-border);
		border-radius: 16px;
		background: var(--party-surface);
		box-shadow: 0 16px 40px var(--party-shadow);
		color: var(--party-ink);
		padding: 8px;
	}
	.menu a,
	.menu button {
		display: block;
		width: 100%;
		border-radius: 10px;
		font-family: var(--font-body);
		font-weight: 600;
		padding: 12px 14px;
		text-align: left;
	}
	.menu a:hover,
	.menu button:hover {
		background: var(--party-muted-control);
	}
	@media (max-width: 560px) {
		header {
			gap: 6px;
		}
		.home {
			font-size: 20px;
		}
		.user span {
			display: none;
		}
	}
</style>
