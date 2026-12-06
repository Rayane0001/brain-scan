// Shared contract between the three workstreams (brain, data/engine, panel/API).
// Changing a type here changes everyone's code: do it in its own PR, reviewed by all three.

export type TypeNoeud = 'fait' | 'section' | 'equipe' | 'outil' | 'processus' | 'role' | 'marche' | 'produit';

/** Nodes read from the documents: they change by re-importing them, never by hand. */
export const DES_DOCUMENTS: TypeNoeud[] = ['fait', 'section'];

/** A node of the brain. A fact node has the fact's id; a section node has the section's id. */
export type Noeud = {
	id: string;
	type: TypeNoeud;
	libelle: string;
	domaine: string;
	x: number;
	y: number;
	z: number;
};

export type TypeLien = 'enonce' | 'depend' | 'appartient';

/** `valide: false` = proposed (by the AI or the search), not yet approved by a human; `raison` says why. */
export type Lien = { source: string; cible: string; type: TypeLien; valide: boolean; raison?: string };

export type Section = {
	id: string;
	page: string;
	titre: string;
	url: string;
	commit: string;
	texte: string;
	/** Last change of the page (YYYY-MM-DD), only when its source gives one: a reason to prefer one page over another. */
	date?: string;
};

/** One section stating one fact. `citation` is copied word for word from the section. */
export type Enonce = {
	section: string;
	valeur: string;
	citation: string;
	/** Written ahead, per decided value: the span of the page to replace, and its corrected wording. Where swapping words would break the sentence. */
	reformulations?: Record<string, [de: string, a: string]>;
};

export type Fait = {
	id: string;
	sujet: string;
	unite: string;
	enonces: Enonce[];
	/** The value a human decided is true; null until someone decides. */
	verite: string | null;
	tranche_par: string | null;
};

/** Trace of one answer given by an AI: what lets us repair later. */
export type Recu = {
	id: string;
	question: string;
	fait: string;
	valeur_donnee: string;
	section: string;
	destinataire: string;
	date: string;
	/** Which AI answered (built-in assistant, or the name of a connected one). */
	via: string;
};

/** A part of the brain that can be exposed to an external AI. A view that is not public needs the API token. */
export type Vue = { id: string; nom: string; domaines: string[]; publique: boolean };

/** Shape of `static/data/brain.json`. */
export type DonneesCerveau = {
	/** true when the corpus is invented; shown on screen. */
	fictif: boolean;
	/** Where a real corpus comes from, shown on screen with its licence. */
	source?: { nom: string; url: string; licence: string };
	noeuds: Noeud[];
	liens: Lien[];
	sections: Section[];
	faits: Fait[];
	recus: Recu[];
	vues: Vue[];
};

export type EtatFait = 'accorde' | 'conflit' | 'desynchronise';
export type EtatNoeud = EtatFait | 'neutre';

export type Reponse =
	| { valeur: string; unite: string; source: Section }
	| { refus: 'conflit'; enonces: Enonce[] };

/** What still carries another value once a fact is decided. */
export type Reparation = { pages: Enonce[]; personnes: Recu[] };

/** What a human already approved. `pages` holds `clePage(fait, section)` keys, `personnes` receipt ids. */
export type Approbations = { pages: string[]; personnes: string[] };

export type Compteurs = { accordes: number; enConflit: number; desynchronises: number };

/** `chemin` lists the node ids the search went through, in order: the brain animates it. */
export type ResultatRecherche = { faits: string[]; sections: string[]; chemin: string[] };

/** Props of any brain component (flat or 3D). The page passes these and nothing else. */
export type PropsCerveau = {
	noeuds: Noeud[];
	liens: Lien[];
	etats: Record<string, EtatNoeud>;
	selection: string | null;
	/** Node ids the last search went through, in order. */
	chemin: string[];
	/** Which wave to play: the scan, or the repair after a decision. */
	onde: 'scan' | 'reparation' | null;
	onselect: (id: string | null) => void;
	/** Asked when the user links two nodes by hand. */
	onlien?: (source: string, cible: string) => void;
	/** What the right-click menu offers on a node or a link, after the brain's own entries (open, link, isolate). */
	actions?: (cible: CibleMenu) => ActionMenu[];
};

export type CibleMenu = { noeud: string } | { source: string; cible: string };
export type ActionMenu = { libelle: string; action: () => void };
