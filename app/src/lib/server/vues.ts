import { error } from '@sveltejs/kit';
import type { Vue } from '@brainscan/moteur/types.ts';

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

/** A JSON object body, or a 400: a malformed body is the caller's mistake, not a server failure. */
export async function corpsJson(requete: Request): Promise<Record<string, unknown>> {
	const corps: unknown = await requete.json().catch(() => null);
	if (!corps || typeof corps !== 'object' || Array.isArray(corps)) error(400, 'Le corps de la requête doit être un objet JSON.');
	return corps as Record<string, unknown>;
}
