import { iaBranchee } from '#lib/server/acces.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ ia: iaBranchee() });
