import { diffMots, diffUnifie, patchSecours, validerPatch } from '@brainscan/moteur/rappel/index.ts';
import type { PatchDocument, Resolution, SegmentDiff } from '@brainscan/moteur/rappel/index.ts';
import type { Fait, Section } from '@brainscan/moteur/types.ts';
import { executer, type ResultatIA } from './execution.ts';
import type { FournisseurIA } from './fournisseur.ts';
import { construireRequete, type ContextePatch } from './requete.ts';

export type ResultatCorrectif = ResultatIA<PatchDocument | null> & {
	contexte: ContextePatch;
	diff: SegmentDiff[] | null;
	unifie: string | null;
};

/** The model proposes only the new passage; section, commit and original come from the verified data. */
export async function proposerCorrectif(
	section: Section, resolution: Resolution, fait: Fait,
	options: { ia: { fournisseur: FournisseurIA } | null; injection?: { sortie: unknown }; delaiMs: number }
): Promise<ResultatCorrectif> {
	const secours = patchSecours(section, resolution, fait);
	if ('refus' in secours) throw new Error(secours.refus);
	const original = secours.patch.original;
	const ancien = fait.enonces.find((e) => e.section === section.id && e.citation === original)!;
	const contexte: ContextePatch = {
		sujet: fait.sujet, unite: fait.unite, valeurDecidee: resolution.valeur, ancienneValeur: ancien.valeur,
		section: { ref: `section:${section.id}`, page: section.page, titre: section.titre }, passage: original
	};
	const resultat = await executer(construireRequete('patch', contexte), options,
		(brut) => {
			if (!brut || typeof brut !== 'object' || Array.isArray(brut) || Object.keys(brut).length !== 1 ||
				typeof (brut as { propose?: unknown }).propose !== 'string') {
				return { ok: false, raisons: ['La réponse doit contenir uniquement le texte proposé.'] };
			}
			const v = validerPatch({ ...secours.patch, propose: (brut as { propose: string }).propose }, [section], resolution, fait);
			return v.ok ? { ok: true, valeur: v.patch } : v;
		},
		() => {
			const v = validerPatch(secours.patch, [section], resolution, fait);
			if (!v.ok) throw new Error(`Correctif de secours invalide : ${v.raisons.join(' ')}`);
			return { repli: secours.patch, raisons: [] };
		});
	const patch = resultat.valeur;
	return {
		...resultat, contexte,
		diff: patch && diffMots(patch.original, patch.propose),
		unifie: patch && diffUnifie(patch, section)
	};
}
