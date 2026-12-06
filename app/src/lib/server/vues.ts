import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { cerveau } from '@brainscan/moteur/donnees.ts';
import type { DonneesCerveau, Vue } from '@brainscan/moteur/types.ts';

// Who may read a view: anyone for a public one, only the holder of the API token for the others.

/** Same result whatever the position of the first different character: the token cannot be guessed by timing. */
function egaux(a: string, b: string) {
	let diff = a.length ^ b.length;
	for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.codePointAt(i) ?? 0) ^ (b.codePointAt(i) ?? 0);
	return diff === 0;
}

/** The view asked for, or the HTTP error that refuses it. `autorisation` is the request's Authorization header. */
export function ouvrirVue(vues: Vue[], id: string, autorisation: string | null, jeton: string | undefined): Vue {
	const vue = vues.find((v) => v.id === id);
	if (!vue) error(404, `Vue inconnue : ${id}`);
	if (vue.publique) return vue;
	if (!jeton) error(503, "Cette vue est privée et aucun jeton d'accès n'est configuré sur ce serveur.");
	if (!autorisation || !egaux(autorisation, `Bearer ${jeton}`)) error(401, 'Jeton manquant ou invalide.');
	return vue;
}

/** A question from the query string: present, and short enough to stay a question. */
export function laQuestion(url: URL): string {
	const question = url.searchParams.get('q')?.trim();
	if (!question || question.length > 300) error(400, 'Paramètre q vide ou trop long (300 caractères au plus).');
	return question;
}

async function lireCorpsBorne(requete: Request, maxOctets: number): Promise<string> {
	if (Number(requete.headers.get('content-length') ?? 0) > maxOctets) error(413, 'Requête trop volumineuse.');
	const lecteur = requete.body?.getReader();
	if (!lecteur) return '';
	const decodeur = new TextDecoder();
	let total = 0;
	let texte = '';
	try {
		for (;;) {
			const { value, done } = await lecteur.read();
			if (done) return texte + decodeur.decode();
			total += value.byteLength;
			if (total > maxOctets) {
				void lecteur.cancel().catch(() => {});
				error(413, 'Requête trop volumineuse.');
			}
			texte += decodeur.decode(value, { stream: true });
		}
	} finally {
		lecteur.releaseLock();
	}
}

/** A JSON object body, or a 400 for malformed input. Some routes also cap the byte length. */
export async function corpsJson(requete: Request, maxOctets?: number): Promise<Record<string, unknown>> {
	const texte = maxOctets === undefined ? undefined : await lireCorpsBorne(requete, maxOctets);
	let corps: unknown;
	try {
		corps = texte === undefined ? await requete.json() : JSON.parse(texte);
	} catch {
		error(400, 'Le corps de la requête doit être un objet JSON.');
	}
	if (!corps || typeof corps !== 'object' || Array.isArray(corps)) error(400, 'Le corps de la requête doit être un objet JSON.');
	return corps as Record<string, unknown>;
}

const court = z.string().max(300);
// Pasted pages come back with each AI request (they are never stored): checked here, capped like the paste page.
const colle = z.object({
	sections: z
		.array(
			z.object({
				id: court,
				page: court,
				titre: court,
				url: z.string().max(2000),
				commit: court,
				texte: z.string().max(20_000),
				date: z.iso.date().optional()
			})
		)
		.max(500),
	faits: z
		.array(
			z.object({
				id: court,
				sujet: court,
				unite: court,
				enonces: z.array(z.object({ section: court, valeur: court, citation: z.string().max(2000) })).max(50),
				verite: court.nullable(),
				tranche_par: court.nullable()
			})
		)
		.max(500)
});

/** The published brain an API address names with ?corpus= (the fictive demo when absent); any other name is a 404. */
export const cerveauDe = (url: URL) => cerveau(url.searchParams.get('corpus') ?? 'nordia') ?? error(404, 'Cerveau inconnu.');

/** The brain a request works on: a published one by its name, or the visitor's own pasted pages. */
export function donneesDe(corps: Record<string, unknown>): Pick<DonneesCerveau, 'faits' | 'sections'> {
	if (corps.colle === undefined) return cerveau(corps.corpus ?? 'nordia') ?? error(404, 'Cerveau inconnu.');
	const lu = colle.safeParse(corps.colle);
	if (!lu.success) error(400, `Pages collées illisibles : ${lu.error.issues[0].path.join('.')}`);
	return lu.data;
}
