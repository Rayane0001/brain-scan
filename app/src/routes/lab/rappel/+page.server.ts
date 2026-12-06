import { error, redirect } from '@sveltejs/kit';
import { estAnglais, prefixe } from '#lib/langue.ts';
import { avanceAutorise } from '#lib/server/rappel/garde.ts';
import type { PageServerLoad } from './$types';

// The old Lab lives on as the Control Center's advanced mode.
export const load: PageServerLoad = ({ url }) => {
	if (!avanceAutorise()) error(404, 'Introuvable');
	redirect(307, prefixe(`/scan/rappel/avance/scenarios${url.search}`, estAnglais(url.pathname)));
};
