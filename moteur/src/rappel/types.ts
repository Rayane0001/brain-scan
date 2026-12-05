import type { Fait, Recu, Reponse, Section } from '../types.ts';

export type Origine = 'session' | 'synthetique' | 'importe';
export type RecuTrace = Recu & { origine: Origine; commit: string | null };
export type EntreeRecu = {
	question: string;
	fait: Fait;
	reponse: Reponse;
	destinataire: string;
	via: string;
	date: string;
	origine: Origine;
};
export type IndexRecus = {
	parFait: ReadonlyMap<string, readonly RecuTrace[]>;
	doublonsParFait: ReadonlyMap<string, number>;
	doublons: number;
};

export type NatureResolution = 'correction' | 'changement';
export type ExceptionValidee = { destinataire: string; valeur: string; motif: string };
export type Resolution = {
	fait: string;
	valeur: string;
	par: string;
	decideLe: string;
	nature: NatureResolution;
	effetLe: string | null;
	valeurPrecedente: string | null;
	exceptions: ExceptionValidee[];
	version: number;
	/** The decision journal line this resolution comes from: the journal stays the one record of decisions. */
	decision?: string;
};

export type Classement = 'errone' | 'perime' | 'exception' | 'incertain' | 'juste' | 'deja_corrige' | 'invalide';
export type RecuClasse = { recu: RecuTrace; classement: Classement; preuve: string };
export type PageAffectee = { fait: string; section: string; page: string; citation: string; valeur: string; sectionInconnue?: true };
export type Impact = {
	fait: string;
	version: number;
	pages: PageAffectee[];
	recus: RecuClasse[];
	destinataires: string[];
	compteurs: Record<Classement, number> & { doublons: number };
};

export type ContexteCorrection = {
	cible: 'page' | 'personne';
	sujet: string;
	valeur: string;
	unite: string;
	citation: string;
	source: Pick<Section, 'titre' | 'page' | 'url'>;
	nature: NatureResolution;
	effetLe: string | null;
};
export type PropositionIA = { objet: string; corps: string };

export type EtatCorrection =
	| 'a_rediger' | 'proposee' | 'approuvee' | 'envoyee_simulee' | 'rejetee' | 'revue_manuelle' | 'obsolete';
export type CibleCorrection =
	| { type: 'page'; section: string }
	| { type: 'personne'; destinataire: string; recus: string[] };
export type PropositionCorrection = { objet: string; texte: string; mode: 'ia' | 'secours' | 'injecte' };
export type ActionRappel =
	| { type: 'ouvrir'; resolution: Resolution; impact: Impact }
	| { type: 'proposer'; id: string; proposition: PropositionCorrection }
	| { type: 'desapprouver'; id: string }
	| { type: 'approuver'; id: string; version: number; incident?: string }
	| { type: 'desapprouver'; id: string; version: number }
	| { type: 'approuverTout'; incident: string; version: number }
	| { type: 'rejeter'; id: string; motif: string }
	| { type: 'revue'; id: string }
	| { type: 'envoyer'; id: string }
	| { type: 'clore'; incident: string }
	| { type: 'rouvrir'; incident: string; decision?: string };
export type EvenementAudit = {
	t: string;
	type: ActionRappel['type'] | 'obsolete';
	incident: string;
	correction: string | null;
	version: number;
	decision?: string;
};
export type Correction = {
	id: string;
	incident: string;
	version: number;
	cible: CibleCorrection;
	etat: EtatCorrection;
	proposition: PropositionCorrection | null;
	journal: EvenementAudit[];
};
export type Incident = {
	id: string;
	fait: string;
	version: number;
	resolution: Resolution;
	impact: Impact;
	corrections: Record<string, Correction>;
	statut: 'ouvert' | 'clos';
};
export type RegistreRappel = { incidents: Record<string, Incident>; journal: EvenementAudit[] };

export type ResultatVerification = { nom: string; attendu: string; obtenu: string; ok: boolean; explication: string };
export type InstantaneReponses = ReadonlyMap<string, Reponse>;
