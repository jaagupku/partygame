<script lang="ts">
	import 'iconify-icon';
	import { tick } from 'svelte';
	import { messages } from '#lib/i18n.js';

	type Props = {
		step: StepDefinition;
	};

	let { step }: Props = $props();
	let textarea: HTMLTextAreaElement;

	const actions = $derived([
		{
			icon: 'fluent:text-bold-16-filled',
			title: $messages.editor.bold,
			run: () => wrapSelection('**', '**')
		},
		{
			icon: 'fluent:text-italic-16-filled',
			title: $messages.editor.italic,
			run: () => wrapSelection('_', '_')
		},
		{
			icon: 'fluent:text-font-size-16-filled',
			title: $messages.editor.largeText,
			run: () => prefixLines('## ')
		},
		{
			icon: 'fluent:text-bullet-list-16-filled',
			title: $messages.editor.bulletList,
			run: () => prefixLines('- ')
		},
		{
			icon: 'fluent:text-quote-16-filled',
			title: $messages.editor.quote,
			run: () => prefixLines('> ')
		},
		{
			icon: 'fluent:text-clear-formatting-16-filled',
			title: $messages.editor.clearFormatting,
			run: clearFormatting
		}
	]);

	function bodyText() {
		return step.body ?? '';
	}

	async function replaceBody(
		nextText: string,
		selectionStart: number,
		selectionEnd: number = selectionStart
	) {
		step.body = nextText;
		await tick();
		textarea.focus();
		textarea.setSelectionRange(selectionStart, selectionEnd);
	}

	function getSelectedRange() {
		return {
			start: textarea.selectionStart,
			end: textarea.selectionEnd
		};
	}

	function getLineRange(text: string, start: number, end: number) {
		const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
		let lineEnd = text.indexOf('\n', end);
		if (lineEnd === -1) {
			lineEnd = text.length;
		}
		return { lineStart, lineEnd };
	}

	function wrapSelection(prefix: string, suffix: string) {
		const text = bodyText();
		const { start, end } = getSelectedRange();
		const selected = text.slice(start, end);
		const replacement = `${prefix}${selected}${suffix}`;
		const nextText = `${text.slice(0, start)}${replacement}${text.slice(end)}`;
		const cursorStart = selected ? start : start + prefix.length;
		const cursorEnd = selected ? start + replacement.length : cursorStart;
		void replaceBody(nextText, cursorStart, cursorEnd);
	}

	function prefixLines(prefix: string) {
		const text = bodyText();
		const { start, end } = getSelectedRange();
		const { lineStart, lineEnd } = getLineRange(text, start, end);
		const selectedLines = text.slice(lineStart, lineEnd);
		const prefixedLines = selectedLines
			.split('\n')
			.map((line) => {
				if (!line.trim()) {
					return line;
				}
				return line.startsWith(prefix) ? line : `${prefix}${line}`;
			})
			.join('\n');
		const nextText = `${text.slice(0, lineStart)}${prefixedLines}${text.slice(lineEnd)}`;
		const addedLength = prefixedLines.length - selectedLines.length;
		void replaceBody(
			nextText,
			start + (start === lineStart ? prefix.length : 0),
			end + addedLength
		);
	}

	function clearFormatting() {
		const text = bodyText();
		const { start, end } = getSelectedRange();
		const range =
			start === end ? getLineRange(text, start, end) : { lineStart: start, lineEnd: end };
		const selected = text.slice(range.lineStart, range.lineEnd);
		const cleaned = selected
			.split('\n')
			.map((line) =>
				line
					.replace(/^(\s*)(#{1,6}\s+|[-*]\s+|>\s+)/, '$1')
					.replace(/\*\*([^*]+)\*\*/g, '$1')
					.replace(/_([^_]+)_/g, '$1')
			)
			.join('\n');
		const nextText = `${text.slice(0, range.lineStart)}${cleaned}${text.slice(range.lineEnd)}`;
		void replaceBody(nextText, range.lineStart, range.lineStart + cleaned.length);
	}
</script>

<div class="body">
	<div class="tools" role="toolbar" aria-label={$messages.editor.formatting}>
		{#each actions as action (action.icon)}
			<button
				type="button"
				class="ed-btn ghost small icon"
				title={action.title}
				aria-label={action.title}
				onclick={action.run}
			>
				<iconify-icon icon={action.icon}></iconify-icon>
			</button>
		{/each}
	</div>
	<textarea
		bind:this={textarea}
		bind:value={step.body}
		rows="2"
		aria-label={$messages.theme.text}
		placeholder={$messages.theme.text}></textarea>
</div>

<style>
	.body {
		border: 1px solid var(--ed-edge);
		border-radius: 8px;
		background: var(--ed-field);
	}
	.body:focus-within {
		border-color: var(--party-primary-ink);
	}
	.tools {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid var(--ed-line);
		padding: 2px 6px;
	}
	.tools button {
		color: var(--party-subtle);
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 44px;
		background: transparent;
		field-sizing: content;
		font-size: 14px;
		outline: none !important;
		padding: 8px 10px;
		resize: vertical;
	}
	@media (max-width: 767px) {
		textarea {
			font-size: 16px;
		}
	}
</style>
