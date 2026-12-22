<script lang="ts">
	import { page } from '$app/state';
	import { messages, pageTitle } from '#lib/i18n.js';
</script>

<svelte:head>
	<title>{pageTitle($messages.error.pageTitle)}</title>
</svelte:head>

<div class="error">
	<p>{page.status}</p>
	<h1 class="page-heading">
		{page.status === 404 ? $messages.error.notFound : $messages.error.other}
	</h1>
	<a class="phone-action" href="/">{$messages.error.home}</a>
</div>

<style>
	.error {
		display: flex;
		max-width: 26rem;
		min-height: 60dvh;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 20px;
		margin-inline: auto;
		text-align: center;
	}
	p {
		color: var(--party-primary-ink);
		font-family: var(--font-display);
		font-size: 5rem;
		font-weight: 700;
		line-height: 1;
	}
</style>
