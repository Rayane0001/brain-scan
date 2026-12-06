import { error, redirect } from '@sveltejs/kit';
import { estAnglais, prefixe } from '#lib/langue.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, parent }) => {
	const { laboAutorise } = await parent();
	if (!laboAutorise) error(404, 'Introuvable');
	redirect(307, prefixe(`/scan/rappel/avance/scenarios${url.search}`, estAnglais(url.pathname)));
};
