import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
// import { sentrySvelteKit } from '@sentry/sveltekit';

export default defineConfig({
	plugins: [
		// sentrySvelteKit({
		// 	org: process.env.SENTRY_ORG,
		// 	project: process.env.SENTRY_PROJECT,
		// 	authToken: process.env.SENTRY_AUTH_TOKEN
		// }),
		sveltekit()
	],
	server: {
		watch: {
			usePolling: true
		},
		host: true
	},
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}']
	}
});
