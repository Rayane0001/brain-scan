import { contientAdresse, contientInstruction, jetonsNumeriques } from '../correction.ts';

export const signauxTexte = (texte: string) => ({ adresse: contientAdresse(texte), instruction: contientInstruction(texte) });
export const nombresDe = (...textes: string[]) => [...new Set(textes.flatMap(jetonsNumeriques))];
export const normaliser = (texte: string) => texte.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu, '');
