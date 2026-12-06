import { rapportDeterministe, validerRapport } from '@brainscan/moteur/rappel/index.ts';
import type { ContexteRapport, RapportIncident } from '@brainscan/moteur/rappel/index.ts';
import { executer, type ResultatIA } from './execution.ts';
import type { FournisseurIA } from './fournisseur.ts';
import { construireRequete, type RequeteConstruite } from './requete.ts';

export type ResultatAnalyse = ResultatIA<RapportIncident> & { contexte: ContexteRapport };

const REPRISE = 'Ton premier brouillon a été refusé par le code. Réécris le rapport entier en respectant toutes les règles ci-dessus et en corrigeant ceci :';

// The model cannot count characters: an over-long text keeps its first whole sentences. Nothing is added and the validator still judges the result.
function phrasesDans(texte: unknown, max: number): unknown {
	if (typeof texte !== 'string' || texte.length <= max) return texte;
	let garde = '';
	for (const phrase of texte.split(/(?<=[.!?])\s+(?=\p{Lu}|«)/u)) {
		if (garde.length + phrase.length + 1 > max) break;
		garde = garde ? `${garde} ${phrase}` : phrase;
	}
	return garde || texte;
}
const raccourcir = (brut: unknown) => brut && typeof brut === 'object' && !Array.isArray(brut)
	? { ...brut, ...('resume' in brut && { resume: phrasesDans(brut.resume, 400) }), ...('explication' in brut && { explication: phrasesDans(brut.explication, 1500) }) }
	: brut;

/** Grouped incident report: the model only explains engine results; a refused draft gets one repair pass, then any failure gives the deterministic report. */
export async function analyser(
	contexte: ContexteRapport,
	options: { ia: { fournisseur: FournisseurIA } | null; injection?: { sortie: unknown }; delaiMs: number }
): Promise<ResultatAnalyse> {
	let refus: string[] = [];
	const essayer = (requete: RequeteConstruite) => executer(requete, options,
		(brut) => {
			const v = validerRapport(raccourcir(brut), contexte);
			if (!v.ok) refus = v.raisons;
			return v.ok ? { ok: true, valeur: v.rapport } : v;
		},
		() => {
			const repli = rapportDeterministe(contexte);
			const v = validerRapport(repli, contexte);
			// Valid by construction; if not, the engine and validator disagree: a bug to surface, not hide.
			if (!v.ok) throw new Error(`Rapport déterministe invalide : ${v.raisons.join(' ')}`);
			return { repli, raisons: [] };
		});
	const requete = construireRequete('rapport', contexte);
	const premier = await essayer(requete);
	if (premier.tentative !== 'fournisseur' || premier.erreur?.type !== 'rejet_validation') return { ...premier, contexte };
	// The model is told the code's own reasons, never its draft or a word of it: the user message stays the minimized context.
	const raisons = refus.map((r) => r.replace(/^(Type d’action inconnu) : .*/, '$1.'));
	const second = await essayer({ ...requete, systeme: `${requete.systeme}\n${REPRISE} ${raisons.join(' ')}` });
	return { ...second, latenceMs: premier.latenceMs + second.latenceMs, contexte };
}
