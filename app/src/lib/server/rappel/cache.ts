// Per-isolate memory: each Cloudflare isolate has its own cache, so a hit is a saving, never a guarantee.
import type { ButIA } from './requete.ts';

export type CleCache = {
	corpus: string; incident: string; version: number; preuves: unknown; fournisseur: string; modele: string; but: ButIA;
};

const hex = (octets: ArrayBuffer) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('');
const sha256 = async (texte: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte)));

/** A digest of every part: the key itself carries no readable content, and evidence changes invalidate it. */
export async function cleCache(c: CleCache): Promise<string> {
	const preuves = await sha256(JSON.stringify(c.preuves));
	return sha256(JSON.stringify([c.corpus, c.incident, c.version, preuves, c.fournisseur, c.modele, c.but]));
}

export function creerCache<T>(options: { max: number; dureeMs: number; maintenant?: () => number }) {
	const { max, dureeMs, maintenant = Date.now } = options;
	const entrees = new Map<string, { valeur: T; expire: number }>();
	return {
		lire(cle: string): T | undefined {
			const e = entrees.get(cle);
			if (!e) return undefined;
			entrees.delete(cle);
			if (e.expire <= maintenant()) return undefined;
			entrees.set(cle, e);
			return e.valeur;
		},
		ecrire(cle: string, valeur: T) {
			entrees.delete(cle);
			entrees.set(cle, { valeur, expire: maintenant() + dureeMs });
			while (entrees.size > max) entrees.delete(entrees.keys().next().value!);
		},
		get taille() {
			return entrees.size;
		}
	};
}
