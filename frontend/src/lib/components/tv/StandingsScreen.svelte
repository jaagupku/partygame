<script lang="ts">
	import { flip } from 'svelte/animate';
	import { locale, messages } from '#lib/i18n.js';
	import { avatarColor } from '#lib/avatar-presets.js';
	import { formatPointsLabel } from '#lib/reveal-format.js';
	import PlayerFace from './PlayerFace.svelte';
	import type { Standing } from './standings.js';
	import TvTitle from './TvTitle.svelte';
	import type { Snippet } from 'svelte';

	let {
		title,
		kicker = '',
		rows,
		aside
	}: { title: string; kicker?: string; rows: Standing[]; aside?: Snippet } = $props();

	const single = $derived(Boolean(aside) || rows.length <= 6);
	const lines = $derived(
		single ? Math.max(6, rows.length) : Math.max(6, Math.ceil(rows.length / 2))
	);
	const small = $derived(lines > 8);
	const top = $derived(Math.max(1, ...rows.map((row) => row.score)));
	const changed = $derived(rows.some((row) => row.gained !== 0));
	const number = $derived(new Intl.NumberFormat($locale));
</script>

<div class="standings">
	<TvTitle {title} {kicker} />
	<div class="content">
		<ol
			class:two={!single}
			class:small
			style:grid-template-rows={`repeat(${lines}, minmax(0, 1fr))`}
		>
			{#each rows as row (row.id)}
				<li class:first={row.place === 1} data-player-id={row.id} animate:flip={{ duration: 500 }}>
					<p class="place">{row.place}</p>
					<PlayerFace player={row.player} size={small ? 44 : single ? 80 : 72} />
					<p class="name">{row.player.name}</p>
					{#if single && !aside}
						<div class="track">
							<div
								style:width={`${Math.max(0, (row.score / top) * 100)}%`}
								style:background={avatarColor(row.player.name)}
							></div>
						</div>
					{/if}
					<p class="score">{number.format(row.score)}</p>
					{#if changed}
						<div class="change">
							<p class:gained={row.gained > 0} class:lost={row.gained < 0}>
								{formatPointsLabel(row.gained)}
							</p>
							<span>
								{#if row.rose}
									<svg viewBox="0 0 32 32" role="img" aria-label={$messages.tv.movedUp}>
										<path d="M16 6l10 12H6Z" /><rect x="12" y="17" width="8" height="9" />
									</svg>
								{/if}
							</span>
						</div>
					{/if}
				</li>
			{/each}
		</ol>
		{@render aside?.()}
	</div>
</div>

<style>
	.standings {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 32px;
		background: var(--party-bg-a);
		padding: 40px 64px;
	}
	.content {
		display: flex;
		min-height: 0;
		flex: 1;
		gap: 40px;
	}
	ol {
		display: grid;
		min-width: 0;
		flex: 1;
		gap: 16px 24px;
		grid-auto-flow: column;
		grid-template-columns: minmax(0, 1fr);
	}
	.two {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	li {
		display: flex;
		min-height: 0;
		align-items: center;
		gap: 32px;
		border: 3px solid transparent;
		border-radius: 28px;
		background: var(--party-surface);
		padding: 0 40px;
	}
	.first {
		border-color: var(--party-primary-ink);
	}
	.place,
	.score {
		font-family: var(--font-display);
		font-size: 56px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.place {
		width: 64px;
		color: var(--party-subtle);
	}
	.first .place {
		color: var(--party-primary-ink);
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 44px;
		font-weight: 700;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.track {
		height: 24px;
		flex: 2.4;
		overflow: hidden;
		border-radius: 999px;
		background: var(--party-border);
	}
	.track div {
		height: 100%;
		border-radius: 999px;
		transition: width 700ms ease;
	}
	.score {
		min-width: 170px;
		text-align: right;
	}
	.change {
		display: flex;
		width: 200px;
		align-items: center;
		justify-content: flex-end;
		gap: 12px;
	}
	.change p {
		border-radius: 999px;
		background: var(--party-border);
		padding: 6px 18px;
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 700;
		line-height: 1.2;
	}
	.change .gained {
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.change .lost {
		background: var(--party-danger);
		color: var(--party-on-danger);
	}
	.change span,
	svg {
		width: 32px;
		height: 32px;
	}
	svg {
		fill: var(--party-primary-ink);
	}
	.two li {
		gap: 20px;
		padding: 0 28px;
	}
	.two .place,
	.two .score {
		font-size: 46px;
	}
	.two .name {
		font-size: 38px;
	}
	.two .score {
		min-width: 120px;
	}
	.two .change {
		width: 170px;
	}
	.small li {
		border-radius: 18px;
	}
	.small .place,
	.small .score,
	.small .name {
		font-size: 30px;
	}
	.small .change p {
		padding: 2px 12px;
		font-size: 24px;
	}
</style>
