import type { PageServerLoad } from './$types';

// The welcome is shown until the visitor has seen it once: the server knows, so a reload renders the right page at once.
export const load: PageServerLoad = ({ cookies }) => ({ accueil: !cookies.get('brainscan-accueil-vu') });
