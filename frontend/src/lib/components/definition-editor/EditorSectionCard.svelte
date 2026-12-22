<script lang="ts">
	import 'iconify-icon';
	import type { Snippet } from 'svelte';

	type Props = {
		id?: string;
		icon: string;
		title: string;
		description: string;
		children?: Snippet;
	};

	let { id, icon, title, description, children }: Props = $props();
</script>

<section {id} class="editor-section-card rounded-3xl border p-5">
	<div class="flex items-start gap-3">
		<div
			class="editor-icon-tile inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
		>
			<iconify-icon {icon}></iconify-icon>
		</div>
		<div>
			<h3 class="editor-text label-title text-2xl">{title}</h3>
			<p class="editor-text-muted text-sm">{description}</p>
		</div>
	</div>

	<div class="mt-4">
		{@render children?.()}
	</div>
</section>
