import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import { svelteKitConfig } from './vite.config.ts';

export default defineConfig({
	plugins: [sveltekit(svelteKitConfig)],
	resolve: {
		conditions: ['browser']
	},
	test: {
		environment: 'jsdom',
		setupFiles: ['src/test-setup.ts'],
		include: ['src/**/*.test.ts']
	}
});
