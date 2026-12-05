import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// Test bench for the brain alone (index.html → src/labo). The component itself ships through the app.
export default defineConfig({
	plugins: [svelte({ compilerOptions: { runes: true } })]
});
