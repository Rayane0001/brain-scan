import brut from '../data/brain.json';
import gitlab from '../data/gitlab.json';
import type { DonneesCerveau } from './types';

// The brain is one file, built offline: replacing data/brain.json changes the data without touching the code.
export const donnees = brut as DonneesCerveau;

/** Every brain the app can open, by the name its URL uses: the fictive demo and a real handbook. */
export const corpus: Record<string, DonneesCerveau> = { nordia: donnees, gitlab: gitlab as DonneesCerveau };

/** The brain named in a URL or a request body; undefined for any other value (not just a missing key). */
export const cerveau = (nom: unknown) => (typeof nom === 'string' && Object.hasOwn(corpus, nom) ? corpus[nom] : undefined);
