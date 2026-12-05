import { json } from '@sveltejs/kit';
import { API_TOKEN } from '$app/env/private';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { traiterMcp } from '#lib/server/mcp.ts';
import { ouvrirVue } from '#lib/server/vues.ts';
import type { RequestHandler } from './$types';

// The MCP door of one view: the same access rule as the REST API (public view, or the API token).
export const POST: RequestHandler = async ({ params, request, url }) => {
	const vue = ouvrirVue(donnees.vues, params.vue, request.headers.get('authorization'), API_TOKEN);
	const message: unknown = await request.json().catch(() => null);
	if (!message || typeof message !== 'object' || Array.isArray(message)) {
		return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Corps JSON illisible.' } }, { status: 400 });
	}
	const { statut, corps } = traiterMcp(
		message,
		request.headers.get('mcp-protocol-version'),
		request.headers.get('mcp-method'),
		donnees,
		vue,
		url.origin
	);
	return corps === null ? new Response(null, { status: statut }) : json(corps, { status: statut });
};
