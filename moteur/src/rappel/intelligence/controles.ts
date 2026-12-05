import { jetonsNumeriques, validerProposition } from '../correction.ts';
import type { ContexteCorrection } from '../types.ts';

// The URL and instruction-echo patterns are private to correction.ts; reach them through its public validator
// rather than copying them. NEED: export them from correction.ts, then replace this probe.
const sonde: ContexteCorrection = {
	cible: 'page', sujet: '', valeur: '', unite: '', citation: '', source: { titre: '', page: '', url: '' },
	nature: 'correction', effetLe: null
};
const ADRESSE = 'Une adresse figure dans le brouillon.';
const INSTRUCTION = 'Le brouillon contient des instructions.';

export function signauxTexte(texte: string): { adresse: boolean; instruction: boolean } {
	const signaux = { adresse: false, instruction: false };
	for (let i = 0; i < texte.length; i += 1000) {
		const verdict = validerProposition({ objet: '·', corps: `{{VALEUR}}{{SOURCE}}${texte.slice(i, i + 1100)}` }, sonde, []);
		if (verdict.ok) continue;
		if (verdict.raisons.includes(ADRESSE)) signaux.adresse = true;
		if (verdict.raisons.includes(INSTRUCTION)) signaux.instruction = true;
	}
	return signaux;
}

export const nombresDe = (...textes: string[]) => [...new Set(textes.flatMap(jetonsNumeriques))];
export const normaliser = (texte: string) => texte.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu, '');
