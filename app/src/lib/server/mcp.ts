import type { Vue } from '@brainscan/moteur/types.ts';
import { chercher, lireFait, voisins } from './vues.ts';

// The MCP door of a view (Model Context Protocol, Streamable HTTP): the same readings as the REST
// addresses, as tools an agent discovers by itself. Written from the specification, revision 2025-11-25:
// one JSON answer per request, no session, no stream. The 2026-07-28 revision (no handshake) is not covered.

export const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const texte = (description: string) => ({ type: 'string', description });
const entree = (nom: string, description: string) => ({
	type: 'object',
	properties: { [nom]: texte(description) },
	required: [nom]
});

const OUTILS = [
	{
		name: 'rechercher',
		title: 'Rechercher dans le cerveau',
		description:
			"Trouve le fait de l'entreprise qui répond à une question. Rend sa valeur et sa source, ou un refus si les pages de l'entreprise se contredisent.",
		inputSchema: entree('question', 'La question, en clair'),
		lire: chercher,
		absent: null
	},
	{
		name: 'lire_fait',
		title: 'Lire un fait',
		description: 'Rend la valeur et la source d’un fait connu par son identifiant, ou un refus si ses pages se contredisent.',
		inputSchema: entree('fait', 'Identifiant du fait, tel que rendu par rechercher'),
		lire: lireFait,
		absent: 'Fait inconnu dans cette vue'
	},
	{
		name: 'voisins',
		title: 'Voisins d’un nœud',
		description: 'Liste les nœuds liés à un nœud du cerveau (pages, équipes, outils, processus), avec la relation.',
		inputSchema: entree('noeud', 'Identifiant du nœud'),
		lire: voisins,
		absent: 'Nœud inconnu dans cette vue'
	}
];

const resultat = (id: unknown, result: object) => ({ jsonrpc: '2.0', id, result });
export const erreur = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
/** What went wrong inside a tool goes back as a result: the model reads it and can try again. */
const contenu = (dit: unknown, isError = false) => ({
	content: [{ type: 'text', text: typeof dit === 'string' ? dit : JSON.stringify(dit) }],
	isError
});

function appeler(vue: Vue, params: unknown) {
	const { name, arguments: fournis } = (params ?? {}) as { name?: unknown; arguments?: Record<string, unknown> };
	const outil = OUTILS.find((o) => o.name === name);
	if (!outil) return null;
	const [nom] = outil.inputSchema.required;
	const valeur = fournis?.[nom];
	if (typeof valeur !== 'string' || !valeur.trim() || valeur.length > 300) {
		return contenu(`Argument « ${nom} » manquant, vide ou trop long (300 caractères au plus).`, true);
	}
	const lu = outil.lire(vue, valeur.trim());
	return lu ? contenu(lu) : contenu(`${outil.absent} : ${valeur}`, true);
}

/** One JSON-RPC message in, one answer out. Null: a notification or a client response, nothing to answer. */
export function traiter(message: unknown, vue: Vue): object | null {
	if (!message || typeof message !== 'object' || Array.isArray(message)) return erreur(null, -32600, 'Requête JSON-RPC invalide');
	const { jsonrpc, id, method, params } = message as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
	if (jsonrpc !== '2.0') return erreur(id ?? null, -32600, 'Requête JSON-RPC invalide');
	if (id === undefined || id === null || typeof method !== 'string') return null;

	if (method === 'initialize') {
		const demandee = (params as { protocolVersion?: unknown } | undefined)?.protocolVersion;
		return resultat(id, {
			protocolVersion: VERSIONS.find((v) => v === demandee) ?? VERSIONS[0],
			capabilities: { tools: {} },
			serverInfo: { name: 'brain-scan', title: `Brain Scan · ${vue.nom}`, version: '0.0.1' },
			instructions:
				"Chaque valeur vient des documents de l'entreprise, avec sa source. Sur un refus, ne donnez aucune valeur : dites que les pages se contredisent."
		});
	}
	if (method === 'ping') return resultat(id, {});
	if (method === 'tools/list') {
		return resultat(id, { tools: OUTILS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })) });
	}
	if (method === 'tools/call') {
		const rendu = appeler(vue, params);
		return rendu ? resultat(id, rendu) : erreur(id, -32602, `Outil inconnu : ${String((params as { name?: unknown })?.name)}`);
	}
	return erreur(id, -32601, `Méthode inconnue : ${method}`);
}
