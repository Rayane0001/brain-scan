import { getContext, setContext } from 'svelte';
import type { Lab } from './lab.svelte.ts';

// One simulation for all advanced views: moving between them keeps the scenario, its receipts and its incident.
const CLE = Symbol('lab-rappel');
export const fournirLab = (lab: Lab) => setContext(CLE, lab);
export function lireLab(): Lab {
	const lab = getContext<Lab | undefined>(CLE);
	if (!lab) throw new Error('lireLab() hors du mode avancé');
	return lab;
}
