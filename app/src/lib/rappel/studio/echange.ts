import { exporterScenario, LIMITES_ECHANGE } from '@brainscan/moteur/rappel/index.ts';

type Exportable = Parameters<typeof exporterScenario>[0];
export type ExportScenarioPrepare = { texte: string; recusInclus: boolean; avertissement: string | null };

const octets = (texte: string) => new TextEncoder().encode(texte).length;

/** Keep portable seed/settings when a full receipt set would exceed the importer's size limits. */
export function preparerExportScenario(s: Exportable): ExportScenarioPrepare {
	const recus = s.recus ?? [];
	const complet = recus.length <= LIMITES_ECHANGE.recus ? exporterScenario(s) : '';
	if (complet && octets(complet) <= LIMITES_ECHANGE.octets) {
		return { texte: complet, recusInclus: recus.length > 0, avertissement: null };
	}

	const texte = exporterScenario({ ...s, recus: [] });
	if (octets(texte) > LIMITES_ECHANGE.octets) {
		throw new Error(`Le scénario seul dépasse la limite d’export (${LIMITES_ECHANGE.octets} octets).`);
	}
	return {
		texte,
		recusInclus: false,
		avertissement: `Les ${recus.length.toLocaleString('fr-FR')} reçus ne sont pas inclus : ils dépassent la limite d’import. La graine et les réglages permettent de les régénérer.`
	};
}
