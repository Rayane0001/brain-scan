import type { Handle } from '@sveltejs/kit/hooks';
import { estAnglais } from '#lib/langue.ts';

// Headers no page needs to opt into. The Content-Security-Policy itself is set in vite.config.ts (csp),
// where SvelteKit can add hashes for its own inline scripts.
const ENTETES = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
	'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

export const handle: Handle = async ({ event, resolve }) => {
	// The text font is on every first screen: fetched with the page, the text is not drawn twice (and nothing under it moves).
	const reponse = await resolve(event, {
		preload: (f) => f.type === 'js' || f.type === 'css' || (f.type === 'font' && f.filename.endsWith('sora-latin-wght-normal.woff2')),
		// The document says its language itself: readers, translators and search engines take it from there.
		transformPageChunk: estAnglais(event.url.pathname) ? undefined : ({ html }) => html.replace('<html lang="en">', '<html lang="fr">')
	});
	for (const [nom, valeur] of Object.entries(ENTETES)) reponse.headers.set(nom, valeur);
	return reponse;
};
