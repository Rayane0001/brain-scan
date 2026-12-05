import brut from '../data/brain.json';
import type { DonneesCerveau } from './types';

// The brain is one file, built offline: replacing data/brain.json changes the data without touching the code.
export const donnees = brut as DonneesCerveau;
