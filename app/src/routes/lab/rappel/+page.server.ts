import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The old Lab lives on as the Control Center's advanced mode.
export const load: PageServerLoad = ({ url }) => redirect(307, `/scan/rappel/avance/scenarios${url.search}`);
