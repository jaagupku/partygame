<script lang="ts">
	import DrawingGameSetup from '#lib/components/drawing/DrawingGameSetup.svelte';
	import CalorieGameSetup from '#lib/components/calories/CalorieGameSetup.svelte';
	import { page } from '$app/state';
	import { messages } from '#lib/i18n.js';
	import PriceGameSetup from '#lib/components/prices/PriceGameSetup.svelte';
	import TriviaGameSetup from '#lib/components/setup/TriviaGameSetup.svelte';
</script>

{#if page.url.searchParams.get('game') === 'drawing_mashup'}
	<DrawingGameSetup />
{:else if page.url.searchParams.get('game') === 'calorie_guessing'}
	<CalorieGameSetup />
{:else if page.url.searchParams.get('game') === 'price_guessing'}
	<PriceGameSetup />
{:else if !page.url.searchParams.get('game') || page.url.searchParams.get('game') === 'trivia'}
	<TriviaGameSetup startWith={page.url.searchParams.get('definition') ?? undefined} />
{:else}
	<p role="status">{$messages.gameCatalog.unavailable}</p>
{/if}
