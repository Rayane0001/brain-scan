import type { Proposition } from '@brainscan/moteur/agent.ts';
import type { EtatRappelAgent, RecuTrace, RegistreRappel } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau, Fait, Lien, Noeud, Reponse } from '@brainscan/moteur/types.ts';
import type { Entree } from './historique.ts';

// The session's shapes, apart so the session itself stays readable.

/** One question asked to the assistant. `fait: null` = nothing in the brain matches. */
export type Echange = {
	question: string;
	fait: Fait | null;
	reponse: Reponse | null;
	par: 'recherche' | 'ia';
	/** Tokens the model used to find the fact; 0 when the search found it alone. */
	jetons: number;
	recu: string | null;
	panne: string | null;
	/** The other facts of the article the question named by its number: one answer shows, the rest are one tap away. */
	autres: Fait[];
};
/** What the session asks a model. Left out, everything still works, without free-form routing or rewording. */
export type IA = {
	nom: string;
	router(question: string): Promise<{ fait: string | null; jetons: number }>;
	rediger(fait: string, section: string, verite: string): Promise<string>;
	agir(consigne: string, etat: Pick<DonneesCerveau, 'noeuds' | 'liens' | 'faits'>, rappel?: EtatRappelAgent): Promise<{ texte: string; propositions: Proposition[] }>;
};
/** What the agent answered to one request: its summary and its proposals, none applied yet. */
export type Conseil = { consigne: string; texte: string; propositions: Proposition[]; panne: string | null; appliquees: Proposition[] };
export type Onde = 'scan' | 'reparation' | null;
/** What the visit leaves to follow up, beside the engine's own states. */
export type Suivi = {
	/** Facts handed to the teams that own their pages. */
	transmis: string[];
	/** Answers someone flagged as wrong: each waits for a human to confirm the value or have the page fixed. */
	signalements: { fait: string; question: string; valeur: string; date: string }[];
	/** Questions nothing in the brain answers: gaps in the documentation. */
	sansReponse: { question: string; fois: number }[];
	/** How the answers were found: counted, so the frugal path is shown and not claimed. */
	usage: { questions: number; parModele: number; jetons: number };
};
/** Everything a visitor changed: what a reload or an export must bring back. Approvals live in the Rappel registry. */
export type Instantane = {
	faits: Fait[];
	recus: RecuTrace[];
	noeuds: Noeud[];
	liens: Lien[];
	registre: RegistreRappel;
	journal: Entree[];
	suivi: Suivi;
};
