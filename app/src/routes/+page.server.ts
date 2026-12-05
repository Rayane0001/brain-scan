import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';
import type { PageServerLoad } from './$types';

// The page says on screen whether a model is connected; the key itself never leaves the server.
// The welcome is shown until the visitor has seen it once: the server knows, so a reload renders the right page at once.
export const load: PageServerLoad = ({ cookies }) => ({ ia: iaBranchee() ? MODELE : null, accueil: !cookies.get('brainscan-accueil-vu') });
