import { error, json } from '@sveltejs/kit';
import { autoriser } from '#lib/server/limite.ts';
import { erreur, traiter, VERSIONS } from '#lib/server/mcp.ts';
import { ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

const APPELS_PAR_MINUTE = 60;

// The MCP endpoint of a view. Only POST: there is no stream to listen to, so GET answers 405 as the protocol asks.
export const POST: RequestHandler = async ({ params, request, url, getClientAddress }) => {
	const vue = ouvrirVue(params.vue);

	// A page from another site must not drive this door through a visitor's browser.
	const origine = request.headers.get('origin');
	if (origine && origine !== url.origin) error(403, 'Origine refusée');
	const version = request.headers.get('mcp-protocol-version');
	if (version && !VERSIONS.includes(version)) error(400, `Version du protocole non prise en charge : ${version}`);

	const message: unknown = await request.json().catch(() => undefined);
	if (message === undefined) return json(erreur(null, -32700, 'JSON illisible'), { status: 400 });
	if ((message as { method?: unknown })?.method === 'tools/call' && !autoriser(`mcp:${getClientAddress()}`, Date.now(), APPELS_PAR_MINUTE)) {
		error(429, 'Trop de demandes en une minute. Réessayez dans un instant.');
	}

	const reponse = traiter(message, vue);
	return reponse ? json(reponse) : new Response(null, { status: 202 });
};
