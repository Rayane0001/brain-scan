import { isHttpError } from '@sveltejs/kit';
import { type creerClient, PanneIA, redigerRappel } from '../ia.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';

export function fournisseurAnthropic(ouvrirClient: () => ReturnType<typeof creerClient>): FournisseurIA {
	return {
		async completer({ systeme, donnees }) {
			try {
				return await redigerRappel(ouvrirClient(), systeme, donnees);
			} catch (e) {
				if (isHttpError(e, 429)) throw new ErreurIA('limite', e.body.message);
				if (e instanceof PanneIA) throw new ErreurIA('fournisseur', e.message);
				throw e;
			}
		}
	};
}
