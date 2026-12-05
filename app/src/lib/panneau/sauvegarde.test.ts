import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { ecrire, lire } from './sauvegarde.ts';
import { creerSession } from './session.svelte.ts';

describe('sauvegarde', () => {
	it('reads back what it wrote', () => {
		const session = creerSession(donnees);
		session.ajouter('role', 'Responsable des notes de frais');
		expect(lire(ecrire(session.instantane, donnees), donnees)).toEqual(session.instantane);
	});
	it('refuses a save of another brain, a broken one, or a file that is not a save', () => {
		const texte = ecrire(creerSession(donnees).instantane, donnees);
		expect(() => lire(texte, { ...donnees, faits: donnees.faits.slice(1) })).toThrow(/autre cerveau/);
		expect(() => lire(JSON.stringify({ ...JSON.parse(texte), liens: null }), donnees)).toThrow(/incomplète/);
		expect(() => lire('pas du json', donnees)).toThrow(/pas une sauvegarde/);
	});
});
