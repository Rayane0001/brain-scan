import type { Classement, Correction, EtatCorrection } from '@brainscan/moteur/rappel/index.ts';

// The one place engine codes become words. A state is never told by colour alone: icon + text, always.

export type Ton = 'conflit' | 'reparer' | 'neutre' | 'encre';
export type Libelle = { texte: string; icone: string; ton: Ton };

export const CLASSEMENTS: Record<Classement, Libelle> = {
	errone: { texte: 'Erronée à l’époque', icone: '▲', ton: 'conflit' },
	perime: { texte: 'Juste à l’époque, changée depuis', icone: '◔', ton: 'neutre' },
	exception: { texte: 'Exception validée', icone: '✦', ton: 'neutre' },
	incertain: { texte: 'À examiner', icone: '◆', ton: 'reparer' },
	juste: { texte: 'Correcte', icone: '●', ton: 'encre' },
	deja_corrige: { texte: 'Déjà corrigée', icone: '✓', ton: 'encre' },
	invalide: { texte: 'Reçu invalide', icone: '✕', ton: 'reparer' }
};
export const ORDRE_CLASSEMENTS = Object.keys(CLASSEMENTS) as Classement[];

export const ETATS: Record<EtatCorrection, Libelle> = {
	a_rediger: { texte: 'À rédiger', icone: '○', ton: 'neutre' },
	proposee: { texte: 'Correction proposée', icone: '◆', ton: 'reparer' },
	approuvee: { texte: 'Correction approuvée', icone: '✓', ton: 'encre' },
	envoyee_simulee: { texte: 'Envoi simulé', icone: '✉', ton: 'encre' },
	rejetee: { texte: 'Rejetée', icone: '✕', ton: 'neutre' },
	revue_manuelle: { texte: 'Revue manuelle', icone: '⚑', ton: 'reparer' },
	obsolete: { texte: 'Obsolète (décision reprise)', icone: '⊘', ton: 'neutre' }
};
export const ORDRE_ETATS = Object.keys(ETATS) as EtatCorrection[];

/** What an approved page fix means here: a change handed to the page's owner, never applied by Brain Scan. */
export const PAGE_APPROUVEE = 'Modification du document proposée au responsable de la page';

export const cibleCorrection = (c: Correction) =>
	c.cible.type === 'page' ? `Page ${c.cible.section}` : `${c.cible.destinataire} · ${c.cible.recus.length} reçu${c.cible.recus.length > 1 ? 's' : ''}`;

export const nombre = (n: number) => n.toLocaleString('fr-FR');
export const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${nombre(n)} ${n > 1 ? plusieurs : un}`;
