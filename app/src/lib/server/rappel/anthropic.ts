import { isHttpError } from '@sveltejs/kit';
import { completerJson, type creerClient, PanneIA } from '../ia.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';

export function fournisseurAnthropic(ouvrirClient: () => ReturnType<typeof creerClient>): FournisseurIA {
	return {
		async completer(requete) {
			try {
				return await completerJson(ouvrirClient(), requete);
			} catch (e) {
				if (isHttpError(e, 429)) throw new ErreurIA('limite', e.body.message);
				if (e instanceof PanneIA) throw new ErreurIA('fournisseur', e.message);
				throw e;
			}
		}
	};
}
