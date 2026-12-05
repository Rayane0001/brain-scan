import { donnees } from '@brainscan/moteur/donnees.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = () => {
	const pages = new Map(donnees.sections.map((s) => [s.url.split('#')[0], s.page]));
	return { pages: [...pages].map(([url, nom]) => ({ url, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')) };
};
