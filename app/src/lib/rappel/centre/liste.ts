// Search, filter, sort and page any list: a view renders one page, never the whole set.

export type Requete<T> = {
	recherche?: string;
	/** The text a search looks into, per item. */
	texte: (x: T) => string;
	filtre?: (x: T) => boolean;
	tri?: (a: T, b: T) => number;
	page: number;
	parPage: number;
};
export type Page<T> = { lignes: T[]; total: number; page: number; pages: number };

export function paginer<T>(items: readonly T[], q: Requete<T>): Page<T> {
	if (!Number.isInteger(q.parPage) || q.parPage < 1) throw new Error(`parPage invalide : ${q.parPage}`);
	const mot = q.recherche?.trim().toLocaleLowerCase('fr') ?? '';
	let retenus = items.filter((x) => (!q.filtre || q.filtre(x)) && (!mot || q.texte(x).toLocaleLowerCase('fr').includes(mot)));
	if (q.tri) retenus = retenus.toSorted(q.tri);
	const pages = Math.max(1, Math.ceil(retenus.length / q.parPage));
	const page = Math.min(Math.max(0, Math.trunc(q.page) || 0), pages - 1);
	return { lignes: retenus.slice(page * q.parPage, (page + 1) * q.parPage), total: retenus.length, page, pages };
}
