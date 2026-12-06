// English lives at the root and French under /fr: one address per language, the form a search engine indexes.
export const estAnglais = (chemin: string) => chemin !== '/fr' && !chemin.startsWith('/fr/');
export const sansLangue = (chemin: string) => (estAnglais(chemin) ? chemin : chemin.slice(3) || '/');
export const prefixe = (chemin: string, anglais: boolean) => (anglais ? chemin : `/fr${chemin === '/' ? '' : chemin}`);
