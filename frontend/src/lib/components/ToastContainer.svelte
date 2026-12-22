<script lang="ts">
	import { messages } from '#lib/i18n.js';
	import { dismissToast, toasts } from '#lib/toast-store.js';
</script>

{#if $toasts.length > 0}
	<div class="toast-region" aria-live="polite" aria-label="Notifications">
		{#each $toasts as toast (toast.id)}
			<div class={`toast toast-${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
				<p>{toast.message}</p>
				{#if toast.action}
					<button
						class="toast-action"
						type="button"
						onclick={() => {
							dismissToast(toast.id);
							toast.action?.run();
						}}
					>
						{toast.action.label}
					</button>
				{/if}
				{#if toast.tone === 'error'}
					<button
						class="toast-close"
						type="button"
						aria-label={$messages.common.close}
						onclick={() => dismissToast(toast.id)}
					>
						x
					</button>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style lang="postcss">
	.toast-region {
		position: fixed;
		/* A page with buttons up there sets another place. */
		top: var(--toast-top, 1rem);
		right: var(--toast-right, 1rem);
		bottom: var(--toast-bottom, auto);
		z-index: 80;
		display: grid;
		width: min(24rem, calc(100vw - 2rem));
		gap: 0.75rem;
		pointer-events: none;
	}

	.toast {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.85rem 0.95rem;
		border: 1px solid;
		border-radius: 1rem;
		box-shadow: 0 18px 40px color-mix(in srgb, var(--party-shadow) 45%, transparent);
		font-weight: 800;
		line-height: 1.35;
		pointer-events: auto;
		backdrop-filter: blur(10px);
		animation: toast-in 180ms ease-out;
	}

	.toast-success {
		border-color: var(--party-soft-success-border);
		color: var(--party-soft-success-text);
		background: var(--party-soft-success-bg);
	}

	.toast-status {
		border-color: var(--party-soft-primary-border);
		color: var(--party-soft-primary-text);
		background: var(--party-soft-primary-bg);
	}

	.toast-error {
		border-color: var(--party-soft-danger-border);
		color: var(--party-soft-danger-text);
		background: var(--party-soft-danger-bg);
	}

	.toast p {
		min-width: 0;
		flex: 1;
	}

	.toast-action {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.toast-close {
		display: grid;
		width: 1.75rem;
		height: 1.75rem;
		place-items: center;
		border-radius: 999px;
		color: currentColor;
		font-size: 1.35rem;
		line-height: 1;
		transition: background-color 120ms ease;
	}

	.toast-close:hover {
		background: var(--party-muted-control);
	}

	@keyframes toast-in {
		from {
			transform: translateY(-0.35rem);
			opacity: 0;
		}
		to {
			transform: translateY(0);
			opacity: 1;
		}
	}
</style>
