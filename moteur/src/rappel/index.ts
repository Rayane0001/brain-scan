import type { DonneesCerveau, Fait } from '../types.ts';
import type {
	ActionRappel, EtatCorrection, Incident,
	InstantaneReponses, RegistreRappel, Resolution, ResultatVerification
} from './types.ts';
export type * from './types.ts';

type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;
const aFaire = (): never => { throw new Error('non implémenté'); };

export const appliquer: (reg: RegistreRappel, action: ActionRappel, maintenant: string) => { registre: RegistreRappel } | { refus: string } = aFaire;
export const progression: (incident: Incident) => Record<EtatCorrection, number> = aFaire;
export const verifierApresResolution: (donnees: Corpus, faits: Fait[], resolution: Resolution, avant: InstantaneReponses) => ResultatVerification[] = aFaire;
export { creerRecu, validerRecu, indexerRecus, versTrace } from './provenance.ts';
export { analyserImpact } from './impact.ts';
export { contexteCorrection, validerProposition, rendre, secours } from './correction.ts';
