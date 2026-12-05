import { rapportDeterministe, validerRapport } from '@brainscan/moteur/rappel/index.ts';
import type { ContexteRapport, RapportIncident } from '@brainscan/moteur/rappel/index.ts';
import { executer, type ResultatIA } from './execution.ts';
import type { FournisseurIA } from './fournisseur.ts';
import { construireRequete } from './requete.ts';

export type ResultatAnalyse = ResultatIA<RapportIncident> & { contexte: ContexteRapport };

/** Grouped incident report: the model only explains engine results; any failure gives the deterministic report. */
export async function analyser(
	contexte: ContexteRapport,
	options: { ia: { fournisseur: FournisseurIA } | null; injection?: { sortie: unknown }; delaiMs: number }
): Promise<ResultatAnalyse> {
	const resultat = await executer(construireRequete('rapport', contexte), options,
		(brut) => {
			const v = validerRapport(brut, contexte);
			return v.ok ? { ok: true, valeur: v.rapport } : v;
		},
		() => {
			const repli = rapportDeterministe(contexte);
			const v = validerRapport(repli, contexte);
			// Valid by construction; if not, the engine and validator disagree: a bug to surface, not hide.
			if (!v.ok) throw new Error(`Rapport déterministe invalide : ${v.raisons.join(' ')}`);
			return { repli, raisons: [] };
		});
	return { ...resultat, contexte };
}
