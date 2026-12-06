import { iaBranchee } from '#lib/server/acces.ts';
import { MODELE } from '#lib/server/ia.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ ia: iaBranchee() ? MODELE : null });
