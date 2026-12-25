<script lang="ts">
	import SvelteMarkdown from 'svelte-markdown';
	import MarkdownHtmlText from './MarkdownHtmlText.svelte';
	import MarkdownImageText from './MarkdownImageText.svelte';
	import MarkdownSafeLink from './MarkdownSafeLink.svelte';

	type Props = {
		source?: string;
		stageVariant?: boolean;
		/** Takes the text size of the element around it. */
		inheritSize?: boolean;
	};

	let { source = '', stageVariant = false, inheritSize = false }: Props = $props();

	const markdownOptions = {
		gfm: true,
		headerIds: false,
		mangle: false
	};

	const renderers: Record<string, unknown> = {
		html: MarkdownHtmlText,
		image: MarkdownImageText,
		link: MarkdownSafeLink
	};
</script>

<div
	class={[
		'step-body-markdown',
		!inheritSize && (stageVariant ? 'text-[34px] leading-snug' : 'text-lg')
	]}
>
	<SvelteMarkdown {source} options={markdownOptions} {renderers} />
</div>

<style lang="postcss">
	.step-body-markdown :global(:first-child) {
		margin-top: 0;
	}

	.step-body-markdown :global(:last-child) {
		margin-bottom: 0;
	}

	.step-body-markdown :global(p) {
		margin: 0.45em 0;
	}

	.step-body-markdown :global(h1),
	.step-body-markdown :global(h2),
	.step-body-markdown :global(h3),
	.step-body-markdown :global(h4),
	.step-body-markdown :global(h5),
	.step-body-markdown :global(h6) {
		margin: 0.35em 0;
		font-weight: 900;
		line-height: 1.05;
		color: var(--party-ink);
	}

	.step-body-markdown :global(h1) {
		font-size: 1.9em;
	}

	.step-body-markdown :global(h2) {
		font-size: 1.55em;
	}

	.step-body-markdown :global(h3) {
		font-size: 1.28em;
	}

	.step-body-markdown :global(ul),
	.step-body-markdown :global(ol) {
		margin: 0.55em 0;
		padding-left: 1.45em;
	}

	.step-body-markdown :global(ul) {
		list-style: disc;
	}

	.step-body-markdown :global(ol) {
		list-style: decimal;
	}

	.step-body-markdown :global(li + li) {
		margin-top: 0.25em;
	}

	.step-body-markdown :global(blockquote) {
		margin: 0.6em 0;
		border-left: 0.25em solid var(--party-primary-ink);
		padding-left: 0.8em;
		color: var(--party-subtle);
		font-style: italic;
	}

	.step-body-markdown :global(strong) {
		font-weight: 900;
	}

	.step-body-markdown :global(em) {
		font-style: italic;
	}

	.step-body-markdown :global(code) {
		border-radius: 0.35rem;
		background: color-mix(in srgb, var(--party-surface-strong), var(--party-ink) 10%);
		padding: 0.08em 0.3em;
		font-size: 0.9em;
	}

	.step-body-markdown :global(a) {
		color: var(--party-primary-ink);
		font-weight: 800;
		text-decoration: underline;
		text-decoration-thickness: 0.08em;
		text-underline-offset: 0.15em;
	}
</style>
