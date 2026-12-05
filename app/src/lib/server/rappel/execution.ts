import { ErreurIA, type FournisseurIA, type TypeErreurIA } from './fournisseur.ts';
import { versPort, type RequeteConstruite } from './requete.ts';

export type Verdict<T> = { ok: true; valeur: T } | { ok: false; raisons: string[] };
export type ResultatIA<T> = {
	mode: 'ia' | 'secours' | 'injecte';
	valeur: T;
	/** Verdict on the returned value; a fallback is checked too. */
	validation: { ok: boolean; raisons: string[] };
	erreur: null | { type: TypeErreurIA; message: string };
	tentative: 'fournisseur' | 'injectee' | 'aucune';
	/** The output that failed, truncated, for display only. */
	brouillonRejete: string | null;
	latenceMs: number;
	requete: RequeteConstruite;
};

export const REPONSE_MAX = 16_000;
const BROUILLON_MAX = 2000;

const sansBalisesCode = (texte: string) => texte.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
const apercu = (brut: unknown) => (typeof brut === 'string' ? brut : JSON.stringify(brut) ?? String(brut)).slice(0, BROUILLON_MAX);

function avecDelai<T>(promesse: Promise<T>, ms: number): Promise<T> {
	let minuterie: ReturnType<typeof setTimeout> | undefined;
	const delai = new Promise<never>((_, rejeter) => {
		minuterie = setTimeout(() => rejeter(new ErreurIA('timeout', `Pas de réponse après ${ms} ms.`)), ms);
	});
	return Promise.race([promesse, delai]).finally(() => clearTimeout(minuterie));
}

/** One flow for every AI purpose: call or injected output → parse → validate → otherwise the deterministic fallback. */
export async function executer<T>(
	requete: RequeteConstruite,
	options: { ia: { fournisseur: FournisseurIA } | null; injection?: { sortie: unknown }; delaiMs: number },
	valider: (brut: unknown) => Verdict<T>,
	/** `raisons` empty = the fallback itself is valid. */
	secours: () => { repli: T; raisons: string[] }
): Promise<ResultatIA<T>> {
	const debut = performance.now();
	let tentative: ResultatIA<T>['tentative'] = 'aucune';
	let rejete: unknown = undefined;
	const fin = (mode: ResultatIA<T>['mode'], valeur: T, validation: ResultatIA<T>['validation'], erreur: ResultatIA<T>['erreur']) => ({
		mode, valeur, validation, erreur, tentative, brouillonRejete: rejete === undefined ? null : apercu(rejete),
		latenceMs: Math.round(performance.now() - debut), requete
	});
	try {
		let brut: unknown;
		if (options.injection) {
			tentative = 'injectee';
			brut = options.injection.sortie;
		} else {
			if (!options.ia) throw new ErreurIA('non_configure', 'Aucun fournisseur IA configuré pour cet usage : version déterministe.');
			tentative = 'fournisseur';
			const texte = await avecDelai(options.ia.fournisseur.completer(versPort(requete)), options.delaiMs);
			rejete = texte;
			if (texte.length > REPONSE_MAX) throw new ErreurIA('reponse_invalide', 'Réponse du modèle trop longue.');
			try {
				brut = JSON.parse(sansBalisesCode(texte));
			} catch {
				throw new ErreurIA('reponse_invalide', 'La réponse du modèle n’est pas du JSON.');
			}
		}
		rejete = brut;
		const verdict = valider(brut);
		if (!verdict.ok) throw new ErreurIA('rejet_validation', verdict.raisons.join(' '));
		rejete = undefined;
		return fin(options.injection ? 'injecte' : 'ia', verdict.valeur, { ok: true, raisons: [] }, null);
	} catch (e) {
		if (!(e instanceof ErreurIA)) throw e;
		const repli = secours();
		return fin('secours', repli.repli, { ok: repli.raisons.length === 0, raisons: repli.raisons },
			{ type: e.type, message: e.message });
	}
}
