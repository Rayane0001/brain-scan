import { error } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import type { PageLoad } from './$types';

// One page of Nordia's handbook, as the brain quotes it: every source link of the product lands here.
export const load: PageLoad = ({ params }) => {
	const sections = donnees.sections.filter((s) => s.url.startsWith(`/nordia/${params.page}#`));
	if (!sections.length) error(404, `Page inconnue du handbook : ${params.page}`);
	return {
		page: sections[0].page,
		sections: sections.map((s) => ({
			...s,
			ancre: s.url.split('#')[1],
			citations: donnees.faits.flatMap((f) => f.enonces.filter((e) => e.section === s.id).map((e) => e.citation))
		}))
	};
};
