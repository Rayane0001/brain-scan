import type { Handle } from '@sveltejs/kit/hooks';

// Headers no page needs to opt into. The Content-Security-Policy itself is set in vite.config.ts (csp),
// where SvelteKit can add hashes for its own inline scripts.
const ENTETES = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
	'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

export const handle: Handle = async ({ event, resolve }) => {
	const reponse = await resolve(event);
	for (const [nom, valeur] of Object.entries(ENTETES)) reponse.headers.set(nom, valeur);
	return reponse;
};
