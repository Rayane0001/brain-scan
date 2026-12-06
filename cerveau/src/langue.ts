import { getContext, setContext } from 'svelte';

// The brain speaks the language of the page around it: French unless the host says otherwise.
const CLE = 'brainscan:anglais';
/** Called once by the host, above every brain. */
export const enAnglais = (anglais: boolean) => setContext(CLE, anglais);
/** Called while a component initialises: gives the French text, or its English twin. */
export function traducteur() {
	const anglais = getContext<boolean | undefined>(CLE) === true;
	return (fr: string, en: string) => (anglais ? en : fr);
}
