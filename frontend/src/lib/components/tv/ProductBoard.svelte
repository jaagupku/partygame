<script lang="ts">
	import CountUp from '#lib/components/guessing/CountUp.svelte';
	import { messages } from '#lib/i18n.js';
	import { fitText } from '#lib/stage/fit-text.js';
	import { lineScale, placeOnLine } from '#lib/stage/number-line.js';
	import type { ProductView } from './product-view.js';
	import { optionColor, optionShape } from './options.js';
	import PlayerFace from './PlayerFace.svelte';
	import TvTitle from './TvTitle.svelte';

	let {
		view,
		players,
		animate = false
	}: { view: ProductView; players: Map<string, Player>; animate?: boolean } = $props();

	const product = $derived(view.products[0]);
	const answer = $derived(product?.value);
	const guesses = $derived(
		view.reveal
			? view.results.filter((result) => result.value !== null && players.has(result.id))
			: []
	);
	const scale = $derived(
		lineScale([...(answer === undefined ? [] : [answer]), ...guesses.map((g) => g.value!)], 4)
	);
	const placed = $derived(
		placeOnLine(
			guesses.map((guess) => ({ id: guess.id, value: guess.value! })),
			scale,
			{ gap: 7.5 }
		)
	);
	const place = (value: number) => ((value - scale.min) / (scale.max - scale.min)) * 100;
	const tagSize = $derived(
		fitText(
			[view.format(answer ?? 0)],
			{ width: view.unit ? 620 : 860, height: 180, maxLines: 1 },
			[136, 120, 104, 88, 72]
		)
	);
	const nameSize = $derived(
		fitText(
			view.products.map((item) => item.title),
			{ width: 410, height: 300, maxLines: 5 },
			[52, 46, 40, 36, 32, 28]
		)
	);
</script>

{#if view.compare}
	<TvTitle title={view.heading} />
	<div class="tiles">
		{#each view.products as item, index (item.id)}
			{@const right = view.reveal && item.id === view.winner}
			{@const voters = view.reveal
				? view.results.filter((r) => r.choice === item.id && players.has(r.id))
				: []}
			<div
				class="tile"
				class:right
				class:wrong={view.reveal && !right}
				data-product={item.id}
				data-correct={view.reveal ? right : undefined}
				style:--tile={optionColor(index)}
			>
				<div class="picture">{@render picture(item)}</div>
				<div class="about">
					<span class="shape">
						<svg viewBox="0 0 64 64" aria-hidden="true"><path d={optionShape(index)} /></svg>
					</span>
					<p class="name" style:font-size={`${nameSize}px`}>{item.title}</p>
					{#if item.detail}<p class="detail">{item.detail}</p>{/if}
					<div class="bottom">
						{#if voters.length}
							<div class="voters">
								{#each voters.slice(0, 12) as voter, i (voter.id)}
									<span style:--delay={`${i * 120}ms`}>
										<PlayerFace
											player={players.get(voter.id)!}
											size={voters.length > 6 ? 44 : 52}
										/>
									</span>
								{/each}
							</div>
						{/if}
						<p class="value">
							{#if view.reveal && item.value !== undefined}
								{view.format(item.value)} <small>{view.unit}</small>
							{/if}
						</p>
					</div>
				</div>
			</div>
		{/each}
	</div>
{:else if product}
	<div class="guess">
		<div class="card">{@render picture(product)}</div>
		<div class="side">
			<div>
				<TvTitle
					title={product.title}
					kicker={view.heading}
					width={920}
					lines={3}
					sizes={[72, 60, 52, 44, 38]}
				/>
				{#if product.detail}<p class="detail big">{product.detail}</p>{/if}
			</div>
			<div class="tag" class:known={view.reveal}>
				{#if view.reveal && answer !== undefined}
					<p data-answer style:font-size={`${tagSize}px`}>
						<CountUp value={answer} format={view.format} {animate} />
					</p>
				{:else}
					<p style:font-size="136px">{view.placeholder}</p>
				{/if}
				{#if view.unit}<p class="unit">{view.unit}</p>{/if}
			</div>
			<div class="line" aria-hidden="true">
				{#if view.reveal && answer !== undefined}
					<div class:late={animate}>
						<div class="axis"></div>
						<div class="mark" style:left={`${place(answer)}%`}></div>
						{#each placed as guess (guess.id)}
							<div class="face" style:left={`${guess.x}%`} style:top={guess.lane ? '0' : '78px'}>
								<PlayerFace player={players.get(guess.id)!} size={72} />
							</div>
						{/each}
						{#each scale.ticks as tick (tick)}
							<p class="tick" style:left={`${place(tick)}%`}>{view.formatTick(tick)}</p>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

{#snippet picture(item: ProductView['products'][number])}
	<img
		src={item.image}
		alt={item.title}
		onerror={(event) => ((event.currentTarget as HTMLImageElement).hidden = true)}
	/>
	<p class="missing">{$messages.priceGame.imageUnavailable}</p>
	{#if item.source}<p class="source">{item.source}</p>{/if}
{/snippet}

<style>
	.guess {
		display: flex;
		min-height: 0;
		flex: 1;
		gap: 56px;
	}
	.card,
	.picture {
		position: relative;
		display: grid;
		min-height: 0;
		flex-shrink: 0;
		background: var(--party-paper);
		color: var(--party-paper-ink);
		place-items: center;
	}
	.card {
		width: 760px;
		border-radius: 32px;
		padding: 32px 32px 48px;
	}
	.picture {
		width: 420px;
		border-radius: 20px;
		padding: 20px 20px 44px;
	}
	img {
		width: 100%;
		height: 100%;
		min-height: 0;
		object-fit: contain;
	}
	.missing {
		display: none;
		font-size: 28px;
		text-align: center;
	}
	img:global([hidden]) {
		display: none;
	}
	img:global([hidden]) + .missing {
		display: block;
	}
	.source {
		position: absolute;
		right: 20px;
		bottom: 10px;
		left: 20px;
		overflow: hidden;
		font-size: 22px;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.side {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		justify-content: space-between;
	}
	.detail {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		font-size: 28px;
		font-weight: 500;
		line-height: 1.2;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		opacity: 0.75;
	}
	.big {
		margin-top: 12px;
		color: var(--party-subtle);
		font-size: 34px;
		opacity: 1;
	}
	.tag {
		display: flex;
		height: 200px;
		align-items: center;
		justify-content: center;
		gap: 24px;
		border: 4px solid var(--party-border);
		border-radius: 32px;
		background: var(--party-surface);
		color: var(--party-subtle);
		padding: 0 40px;
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		transition:
			background-color 300ms ease,
			color 300ms ease;
	}
	.known {
		border-color: transparent;
		background: var(--party-primary);
		color: var(--party-on-primary);
	}
	.unit {
		font-size: 40px;
	}
	.line {
		position: relative;
		height: 214px;
		margin: 0 60px;
	}
	/* The guesses wait for the number to land, so they never give it away. */
	.late {
		animation: line-in 400ms 1700ms ease both;
	}
	.axis {
		position: absolute;
		top: 154px;
		right: 0;
		left: 0;
		height: 8px;
		border-radius: 999px;
		background: var(--party-border);
	}
	.mark {
		position: absolute;
		top: 0;
		width: 6px;
		height: 170px;
		margin-left: -3px;
		border-radius: 999px;
		background: var(--party-primary-ink);
	}
	.face {
		position: absolute;
		width: 72px;
		margin-left: -36px;
	}
	.tick {
		position: absolute;
		top: 176px;
		width: 160px;
		margin-left: -80px;
		color: var(--party-subtle);
		font-size: 26px;
		text-align: center;
	}
	.tiles {
		display: grid;
		min-height: 0;
		flex: 1;
		gap: 24px;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-rows: minmax(0, 1fr);
	}
	.tile {
		display: flex;
		min-width: 0;
		min-height: 0;
		gap: 32px;
		border-radius: 32px;
		background: var(--tile);
		color: var(--party-tile-ink);
		padding: 20px;
		transition:
			background-color 400ms ease,
			box-shadow 400ms ease;
	}
	.right {
		box-shadow:
			0 0 0 5px var(--party-bg-a),
			0 0 0 10px var(--party-primary-ink);
	}
	.wrong {
		background: color-mix(in srgb, var(--tile) 24%, var(--party-surface));
		color: color-mix(in srgb, var(--party-ink) 75%, var(--party-surface));
	}
	.wrong .picture {
		opacity: 0.75;
	}
	.about {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 20px;
		padding: 12px 12px 12px 0;
	}
	.shape {
		display: grid;
		width: 104px;
		height: 104px;
		flex-shrink: 0;
		border-radius: 24px;
		background: var(--party-tile-ink);
		place-items: center;
	}
	.shape svg {
		width: 64px;
		height: 64px;
	}
	.shape path {
		fill: var(--tile);
	}
	.name {
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.bottom {
		display: flex;
		margin-top: auto;
		flex-direction: column;
		gap: 20px;
	}
	.voters {
		display: flex;
		flex-wrap: wrap;
		align-self: flex-start;
		gap: 6px;
		border-radius: 36px;
		background: var(--party-tile-ink);
		padding: 6px;
	}
	.voters span {
		animation: voter-in 320ms var(--delay) cubic-bezier(0.2, 0.9, 0.2, 1.3) both;
	}
	.value {
		min-height: 84px;
		font-family: var(--font-display);
		font-size: 76px;
		font-weight: 700;
		line-height: 84px;
	}
	small {
		display: inline-block;
		font-size: 30px;
		line-height: 1;
	}
	@keyframes line-in {
		from {
			opacity: 0;
		}
	}
	@keyframes voter-in {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.late,
		.voters span {
			animation: none;
		}
	}
</style>
