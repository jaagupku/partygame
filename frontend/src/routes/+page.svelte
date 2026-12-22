<script lang="ts">
	import { goto } from '$app/navigation';
	import CodeInput from '#lib/components/CodeInput.svelte';
	import { OPTION_COLORS } from '#lib/components/tv/options.js';
	import { onMount } from 'svelte';
	import { loadGameCatalog, type GameType } from '#lib/game-catalog.js';

	import { messages } from '#lib/i18n.js';
	let games = $state<GameType[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let code = $state('');

	const colors: Record<string, string> = {
		trivia: OPTION_COLORS[0],
		drawing_mashup: OPTION_COLORS[2],
		price_guessing: OPTION_COLORS[1],
		calorie_guessing: OPTION_COLORS[3]
	};

	function join(event: SubmitEvent) {
		event.preventDefault();
		void goto(code ? `/play?code=${encodeURIComponent(code)}` : '/play');
	}

	async function loadGames() {
		loading = true;
		failed = false;
		try {
			games = await loadGameCatalog();
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadGames();
	});
</script>

<svelte:head>
	<title>{$messages.home.title}</title>
	<meta name="description" content={$messages.home.subtitle} />
	<meta property="og:title" content={$messages.home.title} />
	<meta property="og:description" content={$messages.home.subtitle} />
	<meta property="og:site_name" content={$messages.common.appName} />
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={$messages.home.title} />
	<meta name="twitter:description" content={$messages.home.subtitle} />
</svelte:head>

{#snippet tile(id: string, name: string, caption: string, color: string)}
	<span class="tile" style:background={color} aria-hidden="true">
		{#if id === 'drawing_mashup'}
			<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>
		{:else if id === 'library'}
			<svg viewBox="0 0 24 24">
				<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
			</svg>
		{:else if id === 'calorie_guessing'}
			<small>kcal</small>
		{:else}
			{id === 'price_guessing' ? '€' : '?'}
		{/if}
	</span>
	<span class="name">{name}</span>
	<span class="caption">{caption}</span>
{/snippet}

<div class="landing">
	<section>
		<h1>{$messages.home.joinTitle}</h1>
		<form onsubmit={join}>
			<CodeInput bind:value={code} large autofocus />
			<button type="submit" disabled={code.length > 0 && code.length < 5}>
				{$messages.home.join}
			</button>
		</form>
		<p class="hint">{$messages.home.codeHint}</p>
	</section>

	<section aria-labelledby="game-selector-title">
		<h2 id="game-selector-title">{$messages.home.hostTitle}</h2>
		{#if loading}
			<p role="status">{$messages.gameCatalog.loading}</p>
		{:else if failed}
			<div class="problem" role="alert">
				<p>{$messages.gameCatalog.loadFailed}</p>
				<button class="btn btn-ghost" onclick={loadGames}>{$messages.gameCatalog.retry}</button>
			</div>
		{:else}
			<ul>
				{#each games as game (game.id)}
					{@const copy = $messages.gameCatalog[game.localization_key]}
					{@const color = colors[game.id] ?? OPTION_COLORS[7]}
					<li>
						{#if game.availability === 'available'}
							<a href={`/create?game=${encodeURIComponent(game.id)}`} aria-label={copy.title}>
								{@render tile(game.id, copy.title, copy.caption, color)}
							</a>
						{:else}
							<div class="soon">
								{@render tile(game.id, copy.title, $messages.gameCatalog.comingSoon, color)}
							</div>
						{/if}
					</li>
				{/each}
				<li>
					<a href="/definitions" aria-label={$messages.home.myGames}>
						{@render tile(
							'library',
							$messages.home.myGames,
							$messages.home.myGamesHint,
							'var(--party-media-ink)'
						)}
					</a>
				</li>
			</ul>
		{/if}
	</section>
</div>

<style>
	.landing {
		display: flex;
		min-height: calc(100dvh - 9rem);
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 80px;
	}
	section {
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		gap: 28px;
	}
	h1 {
		font-size: 48px;
		font-weight: 700;
		line-height: 1.1;
	}
	h2 {
		font-size: 28px;
		font-weight: 700;
		text-align: center;
	}
	form {
		display: flex;
		align-items: center;
		gap: 24px;
	}
	form button {
		height: 112px;
		border-radius: 22px;
		background: var(--party-primary);
		color: var(--party-on-primary);
		font-size: 32px;
		font-weight: 700;
		padding: 0 48px;
	}
	form button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	.hint {
		color: var(--party-subtle);
		font-size: 17px;
	}
	.problem {
		display: grid;
		gap: 12px;
		justify-items: center;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 28px 24px;
	}
	li {
		width: 168px;
	}
	a,
	.soon {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.tile {
		display: grid;
		width: 120px;
		height: 120px;
		margin-bottom: 16px;
		border-radius: 32px;
		color: var(--party-tile-ink);
		font-family: var(--font-display);
		font-size: 52px;
		font-weight: 700;
		place-items: center;
		transition: transform 150ms ease;
	}
	:global(:root:not([data-color-mode='dark'])) .tile {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--party-tile-ink) 8%, transparent);
	}
	a:hover .tile,
	a:focus-visible .tile {
		transform: scale(1.05);
	}
	.tile svg {
		width: 60px;
		height: 60px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	small {
		font-size: 58%;
	}
	.soon .tile {
		opacity: 0.45;
	}
	.soon .name {
		color: var(--party-subtle);
	}
	.name {
		font-size: 18px;
		font-weight: 700;
	}
	.caption {
		color: var(--party-subtle);
		font-size: 15px;
	}
	@media (max-width: 719px) {
		.landing {
			justify-content: space-between;
			gap: 40px;
		}
		section:first-child {
			flex: 1;
			align-items: stretch;
			justify-content: center;
			gap: 14px;
		}
		section:last-child {
			align-items: flex-start;
			gap: 16px;
		}
		h1 {
			font-size: 32px;
		}
		h2 {
			font-size: 20px;
		}
		.hint {
			order: -1;
			margin-top: -6px;
			font-size: 15px;
		}
		h1 {
			order: -2;
		}
		form {
			flex-direction: column;
			gap: 14px;
		}
		form button {
			width: 100%;
			height: 64px;
			border-radius: 18px;
			font-size: 24px;
		}
		ul {
			display: grid;
			width: 100%;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 18px 8px;
		}
		li {
			width: auto;
		}
		.tile {
			width: 72px;
			height: 72px;
			margin-bottom: 8px;
			border-radius: 22px;
			font-size: 34px;
		}
		.tile svg {
			width: 38px;
			height: 38px;
		}
		.name {
			font-size: 13px;
			font-weight: 600;
		}
		.caption {
			display: none;
		}
	}
</style>
