import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { traiter } from './mcp.ts';

const vue = (id: string) => donnees.vues.find((v) => v.id === id)!;
const appel = (name: string, args: Record<string, unknown>, v = 'tout') =>
	(traiter({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, vue(v)) as any).result;
const lu = (name: string, args: Record<string, unknown>, v?: string) => JSON.parse(appel(name, args, v).content[0].text);

describe('the MCP door of a view', () => {
	it('agrees on a protocol version it knows, and falls back to its latest', () => {
		const ouvrir = (protocolVersion: string) =>
			(traiter({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion } }, vue('tout')) as any).result;
		expect(ouvrir('2025-06-18')).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: {} } });
		expect(ouvrir('2099-01-01').protocolVersion).toBe('2025-11-25');
	});

	it('lists its three tools and answers nothing to a notification', () => {
		const liste = traiter({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, vue('tout')) as any;
		expect(liste.result.tools.map((o: { name: string }) => o.name)).toEqual(['rechercher', 'lire_fait', 'voisins']);
		expect(liste.result.tools[0].inputSchema).toMatchObject({ type: 'object', required: ['question'] });
		expect(traiter({ jsonrpc: '2.0', method: 'notifications/initialized' }, vue('tout'))).toBeNull();
	});

	it('gives a value with its source, and on a conflict the pages but never their values', () => {
		expect(lu('lire_fait', { fait: 'F-rotation-mdp' })).toMatchObject({
			reponse: { valeur: '90', unite: 'jours', source: { page: 'Politique mots de passe' } }
		});

		const refus = appel('rechercher', { question: 'Quel est le plafond pour un repas ?' });
		const conflit = donnees.faits.find((f) => f.id === 'F-plafond-repas')!;
		expect(JSON.parse(refus.content[0].text)).toMatchObject({ fait: conflit.id, reponse: { refus: 'conflit' } });
		expect(JSON.parse(refus.content[0].text).reponse.pages).toHaveLength(conflit.enonces.length);
		for (const { valeur } of conflit.enonces) expect(refus.content[0].text).not.toContain(`"${valeur}"`);
	});

	it('keeps a view closed on the rest of the brain, and says what went wrong', () => {
		expect(appel('lire_fait', { fait: 'F-rotation-mdp' }, 'frais')).toMatchObject({ isError: true });
		expect(lu('rechercher', { question: 'mots de passe' }, 'frais')).toMatchObject({ fait: null, reponse: null });
		expect(appel('rechercher', {})).toMatchObject({ isError: true });
		expect(lu('voisins', { noeud: 'F-plafond-repas' }).voisins.length).toBeGreaterThan(0);

		expect(traiter({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'effacer' } }, vue('tout'))).toMatchObject({
			error: { code: -32602 }
		});
		expect(traiter({ jsonrpc: '2.0', id: 4, method: 'resources/list' }, vue('tout'))).toMatchObject({ error: { code: -32601 } });
		expect(traiter([], vue('tout'))).toMatchObject({ error: { code: -32600 } });
	});
});
