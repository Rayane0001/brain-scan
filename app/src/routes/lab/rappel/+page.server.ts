import { error, redirect } from '@sveltejs/kit';
import { avanceAutorise } from '#lib/server/rappel/garde.ts';
import type { PageServerLoad } from './$types';

// The old Lab lives on as the Control Center's advanced mode.
export const load: PageServerLoad = ({ url }) => {
	if (!avanceAutorise()) error(404, 'Introuvable');
	redirect(307, `/scan/rappel/avance/scenarios${url.search}`);
};
