import { expect, test } from '@playwright/test';

test('an AI agent connects over MCP and gets a refusal on a fact in conflict', async ({ request }) => {
	const appel = (corps: object) => request.post('/mcp/tout', { data: { jsonrpc: '2.0', ...corps } });
	const init = await (await appel({ id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } })).json();
	expect(init.result.serverInfo.name).toBe('brain-scan');
	const reponse = await (
		await appel({ id: 1, method: 'tools/call', params: { name: 'rechercher', arguments: { question: 'Plafond repas en déplacement ?' } } })
	).json();
	expect(reponse.result.structuredContent).toMatchObject({ fait: 'F-plafond-repas', reponse: { refus: 'conflit' } });
	expect((await request.post('/mcp/inconnue', { data: {} })).status()).toBe(404);
});
