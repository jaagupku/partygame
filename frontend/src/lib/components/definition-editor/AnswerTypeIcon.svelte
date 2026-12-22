<script lang="ts">
	import 'iconify-icon';
	import { getInputKindDetails } from './helpers';

	let { kind, size = 16 }: { kind: PlayerInputKind; size?: number } = $props();

	const details = $derived(getInputKindDetails()[kind]);
</script>

<!-- The colour is the same everywhere the type is shown. -->
<iconify-icon
	icon={details.icon}
	style:color={`var(--party-type-${kind})`}
	style:font-size={`${size}px`}
	aria-hidden="true"
></iconify-icon>
