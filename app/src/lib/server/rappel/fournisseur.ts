/** Provider-agnostic port: the drafting flow only knows this, never a vendor SDK. */
export type RequeteIA = { systeme: string; donnees: string };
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
