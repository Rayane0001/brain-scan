import type { Reroute } from '@sveltejs/kit/hooks';
import { sansLangue } from '#lib/langue.ts';

// /fr/scan renders the same page as /scan: the address alone carries the language.
export const reroute: Reroute = ({ url }) => sansLangue(url.pathname);
