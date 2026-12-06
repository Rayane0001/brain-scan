import { page } from '$app/state';
import { estAnglais, prefixe, sansLangue } from './langue.ts';

export const en = () => estAnglais(page.url.pathname);
/** The English text, or its French twin on a /fr address. */
export const t = (fr: string, anglais: string) => (en() ? anglais : fr);
/** An internal address, in the visitor's language. A document hosted elsewhere keeps its own address. */
export const l = (chemin: string) => (chemin.startsWith('/') ? prefixe(chemin, en()) : chemin);
/** Where the visitor is, whatever the language. */
export const chemin = () => sansLangue(page.url.pathname);
