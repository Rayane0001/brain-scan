import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';

// The page says on screen whether a model is connected; the key itself never leaves the server.
export const load = () => ({ ia: iaBranchee() ? MODELE : null });
