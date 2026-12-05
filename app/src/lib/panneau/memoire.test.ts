import { beforeEach, expect, it, vi } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { memoire } from './memoire.ts';
import { creerSession } from './session.svelte.ts';

const CLE = 'brainscan:session:1';
const garde = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
	getItem: (cle: string) => garde.get(cle) ?? null,
	setItem: (cle: string, valeur: string) => garde.set(cle, valeur)
});
beforeEach(() => garde.clear());

it('brings back, in a new session, what the first one decided', () => {
	const avant = creerSession(donnees);
	const garder = memoire(avant, () => false);
	garder();
	avant.trancher('F-plafond-repas', '28');
	garder();

	const apres = creerSession(donnees);
	memoire(apres, () => false)();
	expect(apres.compteurs.desynchronises).toBe(1);
	expect(apres.compteurs).toEqual(avant.compteurs);
});

it('starts from the published brain when the entry cannot be read', () => {
	garde.set(CLE, '{oops');
	const session = creerSession(donnees);
	memoire(session, () => false)();
	expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
	expect(JSON.parse(garde.get(CLE)!).etat.faits).toEqual(donnees.faits);
});

it('writes nothing while paused, so a guided tour never replaces the visitor’s work', () => {
	const session = creerSession(donnees);
	session.trancher('F-teletravail', '3');
	let pause = false;
	const garder = memoire(session, () => pause);
	garder();
	const ecrit = garde.get(CLE);

	pause = true;
	session.remettreAZero();
	garder();
	expect(garde.get(CLE)).toBe(ecrit);
});
