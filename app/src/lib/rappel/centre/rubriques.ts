// The Control Center's map. Operational views read the session; advanced ones a synthetic simulation.

export type Rubrique = { chemin: string; libelle: string; resume: string };

export const OPERATIONNEL: Rubrique[] = [
	{ chemin: '/scan/rappel', libelle: 'Vue d’ensemble', resume: 'Où en sont les incidents de cette session' },
	{ chemin: '/scan/rappel/incidents', libelle: 'Incidents', resume: 'Décision, impact, corrections, clôture' },
	{ chemin: '/scan/rappel/impact', libelle: 'Analyse d’impact', resume: 'Ce qu’une décision touche' },
	{ chemin: '/scan/rappel/recus', libelle: 'Explorateur de reçus', resume: 'Chaque réponse donnée, et son classement' }
];
export const AVANCE: Rubrique[] = [
	{ chemin: '/scan/rappel/avance/scenarios', libelle: 'Scénarios', resume: 'Construire et rejouer un cas synthétique' },
	{ chemin: '/scan/rappel/avance/ia', libelle: 'Intelligence artificielle', resume: 'Sorties validées, injectées, rejetées' },
	{ chemin: '/scan/rappel/avance/performance', libelle: 'Performance', resume: 'Mesures dans ce navigateur' },
	{ chemin: '/scan/rappel/avance/confiance', libelle: 'Confiance et audit', resume: 'Régressions et journal d’audit' }
];

export const rubrique = (chemin: string) =>
	[...OPERATIONNEL, ...AVANCE].find((r) => r.chemin === chemin.replace(/\/$/, '')) ?? null;
export const estAvance = (chemin: string) => chemin.startsWith('/scan/rappel/avance');
