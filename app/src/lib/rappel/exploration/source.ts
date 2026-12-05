import type { Classement, Incident, RecuTrace, RegistreRappel } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';

/** What every exploration view reads: the session's real data, or the advanced mode's labelled simulation. */
export type SourceRappel = {
	genre: 'session' | 'simulation';
	libelle: string;
	donnees: Pick<DonneesCerveau, 'faits' | 'sections' | 'liens'> & Partial<Pick<DonneesCerveau, 'noeuds'>>;
	recus: readonly RecuTrace[];
	registre: RegistreRappel;
};

export const GENRES: Record<SourceRappel['genre'], string> = {
	session: 'Données de la session',
	simulation: 'Simulation synthétique'
};

/** The asked incident, else the latest open one, else the latest one. */
export function incidentActif(source: SourceRappel, id?: string | null): Incident | null {
	const { incidents } = source.registre;
	if (id && Object.hasOwn(incidents, id)) return incidents[id];
	const tous = Object.values(incidents);
	return tous.findLast((i) => i.statut === 'ouvert') ?? tous.at(-1) ?? null;
}

export const CLASSEMENTS: readonly Classement[] = ['errone', 'incertain', 'invalide', 'perime', 'exception', 'deja_corrige', 'juste'];

/** Words a first-time reader understands; the engine's codes stay in the data. */
export const LIBELLES: Record<Classement, { court: string; long: string; couleur: string }> = {
	errone: { court: 'À corriger', long: 'Faux le jour où il a été donné', couleur: 'var(--conflit)' },
	incertain: { court: 'Incertain', long: 'Applicabilité inconnue : revue humaine', couleur: 'var(--reparer)' },
	invalide: { court: 'Invalide', long: 'Reçu mal formé : revue humaine', couleur: 'color-mix(in oklch, var(--reparer) 55%, var(--surface-2))' },
	perime: { court: 'Juste à l’époque', long: 'Correct avant le changement de règle', couleur: 'var(--machine)' },
	exception: { court: 'Exception', long: 'Couvert par une exception approuvée', couleur: 'var(--neutre)' },
	deja_corrige: { court: 'Déjà corrigé', long: 'Correction livrée ou réponse juste ensuite', couleur: 'color-mix(in oklch, var(--accord) 45%, var(--surface-2))' },
	juste: { court: 'Juste', long: 'Donne la valeur décidée', couleur: 'var(--accord)' }
};
