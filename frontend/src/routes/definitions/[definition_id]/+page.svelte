<script lang="ts">
	import DefinitionEditor from '#lib/components/definition-editor/DefinitionEditor.svelte';
	import { messages } from '#lib/i18n.js';

	const { data } = $props();
</script>

<svelte:head>
	<title
		>{$messages.definitions.editDefinitionTitle}
		{data.params.definition_id} | {$messages.common.appName}</title
	>
</svelte:head>

<!-- Importing a game while editing another one changes only the address. -->
{#key data.params.definition_id}
	<DefinitionEditor definitionId={data.params.definition_id} />
{/key}
