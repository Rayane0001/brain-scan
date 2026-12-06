import { completerJson, PanneIA, type creerClient } from '../ia.ts';
import { ErreurIA, type FournisseurIA } from './fournisseur.ts';

/**
 * Wraps the app's default chat client (NVIDIA after PR32) as a Rappel FournisseurIA.
 * No second SDK: same creerClient / completerJson as the assistant routes.
 */
export function fournisseurAssistant(ouvrirClient: () => ReturnType<typeof creerClient>): FournisseurIA {
	return {
		async completer(requete) {
			try {
				return await completerJson(ouvrirClient(), requete);
			} catch (e) {
				if (!(e instanceof PanneIA)) throw e;
				// Match the NVIDIA client's own messages so rediger can show a truthful fallback reason.
				if (e.statut === 503 && /saturé/.test(e.message)) throw new ErreurIA('limite', e.message);
				if (e.statut === 503 && /injoignable/.test(e.message)) throw new ErreurIA('timeout', e.message);
				throw new ErreurIA('fournisseur', e.message);
			}
		}
	};
}
