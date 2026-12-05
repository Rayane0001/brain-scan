/** Provider-agnostic port: the drafting flow only knows this, never a vendor SDK. */
export type ButIA = 'correction' | 'rapport' | 'patch';
/** The exact object a provider sends, built only by construireRequete and shown by the privacy inspector. */
export type RequeteIA = { but: ButIA; systeme: string; utilisateur: string; schema: Record<string, unknown>; maxTokens: number };
export type FournisseurIA = { completer(requete: RequeteIA): Promise<string> };

export type TypeErreurIA =
	| 'non_configure' | 'timeout' | 'limite' | 'fournisseur' | 'reponse_invalide' | 'rejet_validation';

export class ErreurIA extends Error {
	readonly type: TypeErreurIA;
	constructor(type: TypeErreurIA, message: string) {
		super(message);
		this.type = type;
	}
}
