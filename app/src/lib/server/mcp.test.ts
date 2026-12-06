import { describe, expect, it } from 'vitest';
import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
import { traiterMcp } from './mcp.ts';

const vue = donnees.vues.find((v) => v.id === 'tout')!;
const V = '2026-07-28';
const moderne = (method: string, params: Record<string, unknown> = {}, entete: string | null = V) =>
	traiterMcp(
		{ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': entete ?? V } } },
		entete,
		method,
		donnees,
		vue,
		'https://brainscan.test'
	);
const corps = (r: { corps: unknown }) => r.corps as { result?: Record<string, unknown>; error?: { code: number } };

describe('MCP', () => {
	it('answers the legacy handshake and the modern discovery', () => {
		const init = traiterMcp({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, null, null, donnees, vue, '');
		expect(corps(init).result).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: {} } });
		expect(corps(moderne('server/discover')).result?.supportedVersions).toContain(V);
	});

	it('rejects an unsupported version and headers that disagree with the body', () => {
		const vieille = moderne('tools/list', {}, '1900-01-01');
		expect(vieille.statut).toBe(400);
		expect(corps(vieille).error?.code).toBe(-32022);
		const decale = traiterMcp(
			{ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': V } } },
			'2025-11-25',
			'tools/list',
			donnees,
			vue,
			''
		);
		expect(corps(decale).error?.code).toBe(-32020);
	});

	it('acknowledges a notification without a body, and knows no other method', () => {
		expect(traiterMcp({ jsonrpc: '2.0', method: 'notifications/initialized' }, null, null, donnees, vue, '')).toEqual({ statut: 202, corps: null });
		expect(moderne('resources/list').statut).toBe(404);
	});

	it('refuses to give a value while the pages disagree, and says where they do', () => {
		const r = corps(moderne('tools/call', { name: 'rechercher', arguments: { question: 'Combien pour déjeuner en mission ?' } })).result!;
		const texte = (r.content as { text: string }[])[0].text;
		expect(texte).toContain('pas de réponse');
		expect(texte).toContain('https://brainscan.test/nordia/politique-de-frais#repas-en-deplacement');
		expect(texte).toContain('À choisir par : Équipe Finance.');
		expect(r.structuredContent).toMatchObject({ fait: 'F-plafond-repas', reponse: { refus: 'conflit' }, responsables: ['Équipe Finance'] });
	});

	it('gives an agreed value with its source, and reports bad input inside the result', () => {
		const ok = corps(moderne('tools/call', { name: 'lire_fait', arguments: { fait: 'F-rotation-mdp' } })).result!;
		expect((ok.content as { text: string }[])[0].text).toContain('90 jours');
		const vide = corps(moderne('tools/call', { name: 'rechercher', arguments: { question: ' ' } })).result!;
		expect(vide.isError).toBe(true);
		expect(corps(moderne('tools/call', { name: 'effacer', arguments: {} })).error?.code).toBe(-32602);
	});

	it('reads a rule in words without a stray space, and keeps a real source link whole', () => {
		const vca = corpus.vca;
		const r = traiterMcp(
			{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'lire_fait', arguments: { fait: 'F-vca-duel' }, _meta: { 'io.modelcontextprotocol/protocolVersion': V } } },
			V,
			'tools/call',
			vca,
			vca.vues.find((v) => v.id === 'jury')!,
			'https://brainscan.test'
		);
		const texte = (corps(r).result!.content as { text: string }[])[0].text;
		expect(texte).toContain('dit le mieux noté (« ');
		expect(texte).toContain('https://vca.euratechnologies.com/reglement');
		expect(texte).not.toContain('brainscan.testhttps');
	});
});
