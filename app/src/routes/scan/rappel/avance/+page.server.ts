import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, parent }) => {
	const { laboAutorise } = await parent();
	if (!laboAutorise) error(404, 'Introuvable');
	redirect(307, `/scan/rappel/avance/scenarios${url.search}`);
};
