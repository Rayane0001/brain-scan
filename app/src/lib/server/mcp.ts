import type { DonneesCerveau, Fait, Reponse, Vue } from '@brainscan/moteur/types.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import { enumerer, responsables } from '#lib/responsables.ts';

// MCP server over Streamable HTTP, stateless, JSON responses only. Two tools, read-only, on one view of the brain.
// Modern clients (2026-07-28) send their version with every request; older ones open with `initialize`.
// Spec: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http

const MODERNE = '2026-07-28';
const ANCIENNES = ['2025-11-25', '2025-06-18', '2025-03-26'];
const VERSION = 'io.modelcontextprotocol/protocolVersion';
const SERVEUR = { name: 'brain-scan', title: 'Brain Scan', version: '1.0.0' };
const CONSIGNES =
	"Brain Scan donne la valeur en vigueur d'un fait de l'entreprise avec sa source, ou refuse quand les pages se contredisent. Ne devine jamais une valeur refusée : dis qu'un humain doit choisir la bonne valeur.";

const OUTILS = [
	{
		name: 'rechercher',
		title: 'Chercher un fait',
		description:
			"Pose une question sur l'entreprise (règle, montant, délai). Renvoie la valeur avec sa source, ou un refus si les pages se contredisent.",
		inputSchema: { type: 'object', properties: { question: { type: 'string', maxLength: 300 } }, required: ['question'] }
	},
	{
		name: 'lire_fait',
		title: 'Lire un fait',
		description: "Lit un fait par son identifiant (par exemple F-plafond-repas) : valeur et source, ou refus s'il est en conflit.",
		inputSchema: { type: 'object', properties: { fait: { type: 'string' } }, required: ['fait'] }
	}
];

type Message = { jsonrpc?: unknown; id?: string | number | null; method?: unknown; params?: Record<string, unknown> };
export type ReponseMcp = { statut: number; corps: unknown };

const erreur = (statut: number, id: Message['id'], code: number, message: string, data?: unknown): ReponseMcp => ({
	statut,
	corps: { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data === undefined ? {} : { data }) } }
});
const resultat = (id: Message['id'], result: unknown): ReponseMcp => ({ statut: 200, corps: { jsonrpc: '2.0', id, result } });
const outil = (id: Message['id'], texte: string, structure: unknown, isError = false) =>
	resultat(id, { resultType: 'complete', content: [{ type: 'text', text: texte }], structuredContent: structure, isError });

// A rule in words has no unit: no stray space before it.
const avecUnite = (valeur: string, unite: string) => `${valeur} ${unite}`.trim();

function enTexte(fait: Fait, reponse: Reponse, donnees: DonneesCerveau, origine: string): string {
	if (!('refus' in reponse)) {
		return `${fait.sujet} : ${avecUnite(reponse.valeur, reponse.unite)}. Source : ${reponse.source.page} · ${reponse.source.titre} (${new URL(reponse.source.url, origine)}).`;
	}
	const pages = reponse.enonces.map((e) => {
		const s = donnees.sections.find((x) => x.id === e.section)!;
		return `- ${s.page} · ${s.titre} dit ${avecUnite(e.valeur, fait.unite)} (« ${e.citation} », ${new URL(s.url, origine)})`;
	});
	// Who to send the person to: an agent that cannot answer can at least say who can.
	const equipes = responsables(fait, donnees);
	const qui = equipes.length ? ` À choisir par : ${enumerer(equipes)}.` : '';
	return `${fait.sujet} : pas de réponse, les pages se contredisent. Un humain doit choisir la bonne valeur dans Brain Scan.${qui}\n${pages.join('\n')}`;
}

function appeler(id: Message['id'], params: Record<string, unknown>, donnees: DonneesCerveau, vue: Vue, origine: string): ReponseMcp {
	const args = (params.arguments ?? {}) as Record<string, unknown>;
	const dansVue = (f: Fait) => vue.domaines.includes(donnees.noeuds.find((n) => n.id === f.id)?.domaine ?? '');
	let fait: Fait | undefined;
	if (params.name === 'rechercher') {
		const question = typeof args.question === 'string' ? args.question.trim() : '';
		if (!question || question.length > 300) return outil(id, 'Question vide ou trop longue (300 caractères au plus).', null, true);
		const trouve = rechercher(question, donnees, vue).faits[0];
		fait = donnees.faits.find((f) => f.id === trouve);
		if (!fait) return outil(id, "Aucun fait de l'entreprise ne répond à cette question.", { fait: null }, false);
	} else if (params.name === 'lire_fait') {
		fait = donnees.faits.find((f) => f.id === args.fait && dansVue(f));
		if (!fait) return outil(id, `Fait inconnu dans cette vue : ${String(args.fait)}`, null, true);
	} else {
		return erreur(200, id, -32602, `Outil inconnu : ${String(params.name)}`);
	}
	const reponse = repondre(fait, donnees.sections);
	return outil(id, enTexte(fait, reponse, donnees, origine), { fait: fait.id, reponse, responsables: responsables(fait, donnees) });
}

/** One JSON-RPC message in, one HTTP answer out. `entete` is the MCP-Protocol-Version header, `methode` the Mcp-Method one. */
export function traiterMcp(
	message: Message,
	entete: string | null,
	methode: string | null,
	donnees: DonneesCerveau,
	vue: Vue,
	origine: string
): ReponseMcp {
	const { id, method } = message;
	const params = message.params ?? {};
	if (message.jsonrpc !== '2.0' || typeof method !== 'string') return erreur(400, id, -32600, 'Requête JSON-RPC invalide.');
	if (id === undefined) return { statut: 202, corps: null }; // a notification: nothing to answer

	if (method === 'initialize') {
		const demandee = String(params.protocolVersion ?? '');
		return resultat(id, {
			protocolVersion: ANCIENNES.includes(demandee) ? demandee : ANCIENNES[0],
			capabilities: { tools: {} },
			serverInfo: SERVEUR,
			instructions: CONSIGNES
		});
	}

	const version = (params._meta as Record<string, unknown> | undefined)?.[VERSION];
	if (version !== undefined) {
		if (version !== entete || (methode !== null && methode !== method)) {
			return erreur(400, id, -32020, 'Les en-têtes MCP ne correspondent pas au corps de la requête.');
		}
		if (version !== MODERNE) return erreur(400, id, -32022, 'Unsupported protocol version', { supported: [MODERNE, ...ANCIENNES], requested: version });
	}

	switch (method) {
		case 'server/discover':
			return resultat(id, {
				resultType: 'complete',
				supportedVersions: [MODERNE, ...ANCIENNES],
				capabilities: { tools: {} },
				_meta: { 'io.modelcontextprotocol/serverInfo': SERVEUR },
				instructions: CONSIGNES,
				ttlMs: 3_600_000,
				cacheScope: 'public'
			});
		case 'ping':
			return resultat(id, {});
		case 'tools/list':
			return resultat(id, { resultType: 'complete', tools: OUTILS, ttlMs: 3_600_000, cacheScope: 'public' });
		case 'tools/call':
			return appeler(id, params, donnees, vue, origine);
		default:
			return erreur(404, id, -32601, `Méthode inconnue : ${method}`);
	}
}
