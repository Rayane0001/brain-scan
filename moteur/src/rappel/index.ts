import type { DonneesCerveau, Fait, Recu, Section } from '../types.ts';
import type {
	ActionRappel, ContexteCorrection, EntreeRecu, EtatCorrection, Impact, Incident, IndexRecus,
	InstantaneReponses, Origine, PropositionIA, RecuTrace, RegistreRappel, Resolution, ResultatVerification
} from './types.ts';
export type * from './types.ts';

type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;
const aFaire = (): never => { throw new Error('non implémenté'); };

export const creerRecu: (entree: EntreeRecu, existants: readonly RecuTrace[], sections: Section[]) => RecuTrace | null = aFaire;
export const validerRecu: (r: unknown, donnees: Corpus) => { ok: true; recu: RecuTrace } | { ok: false; raison: string } = aFaire;
export const indexerRecus: (recus: readonly RecuTrace[]) => IndexRecus = aFaire;
export const versTrace: (recu: Recu | RecuTrace, origineParDefaut: Origine) => RecuTrace = aFaire;
export const analyserImpact: (donnees: Corpus, resolution: Resolution, index: IndexRecus, dejaCorriges: ReadonlySet<string>) => Impact = aFaire;
export const contexteCorrection: (impact: Impact, resolution: Resolution, cible: ContexteCorrection['cible'], donnees: Corpus) => ContexteCorrection = aFaire;
export const validerProposition: (brut: unknown, ctx: ContexteCorrection, valeursInterdites: string[]) =>
	{ ok: true; proposition: PropositionIA } | { ok: false; raisons: string[] } = aFaire;
export const rendre: (p: PropositionIA, ctx: ContexteCorrection) => { objet: string; texte: string } = aFaire;
export const secours: (ctx: ContexteCorrection) => PropositionIA = aFaire;
export const appliquer: (reg: RegistreRappel, action: ActionRappel, maintenant: string) => { registre: RegistreRappel } | { refus: string } = aFaire;
export const progression: (incident: Incident) => Record<EtatCorrection, number> = aFaire;
export const verifierApresResolution: (donnees: Corpus, faits: Fait[], resolution: Resolution, avant: InstantaneReponses) => ResultatVerification[] = aFaire;
