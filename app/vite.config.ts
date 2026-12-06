import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// A page's styles travel inside its HTML: no stylesheet request stands between the visitor and the first paint.
			inlineStyleThreshold: 20000,
			// No third-party origin anywhere: scripts, styles, fonts and API calls all come from this site.
			// Framing stays allowed on purpose: the jury may open the demo inside a slide or a page of theirs.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'font-src': ['self'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self']
				}
			}
		})
	],
	// Vite inlines tiny font subsets as data: URLs, which the CSP's font-src 'self' blocks: fonts always ship as files.
	build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
	// moteur/ and cerveau/ are sibling projects: let the dev server read them.
	server: { fs: { allow: ['..'] } },
	// In dev, a pre-bundled second copy of SvelteKit made `error(404)` come out as a plain 500:
	// the server no longer recognised its own error class.
	ssr: { optimizeDeps: { exclude: ['@sveltejs/kit'] } },
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
