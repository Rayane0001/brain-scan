import { expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { enConflit } from '@brainscan/moteur/moteur.ts';
import { guider } from './guide.ts';
import { creerSession, type Session } from './session.svelte.ts';

const guide = (s: Session) =>
	guider({ faits: s.faits, recus: s.recus, approuve: s.approuve, choisi: s.faitChoisi, echange: s.echange });

it('leads a newcomer through see, decide, repair, then to the next contradiction', async () => {
	const session = creerSession(donnees);

	// See: nothing chosen, the first contradiction is one click away.
	expect(guide(session)).toMatchObject({ temps: 0, action: { faire: 'ouvrir', libelle: 'Voir le premier' } });
	session.selectionner(guide(session).action!.fait.id);

	// Decide: the choice is on the sheet; the guide only offers to see the assistant refuse, once.
	expect(guide(session)).toMatchObject({ temps: 1, action: { faire: 'demander', principale: false } });
	await session.demander(`${session.faitChoisi!.sujet} ?`);
	expect(guide(session)).toMatchObject({ temps: 1, action: null });

	// Repair: what is left is counted, and approving belongs to the repair block.
	await session.trancher('F-plafond-repas', '28');
	expect(guide(session)).toMatchObject({ temps: 2, action: null });
	expect(guide(session).texte).toContain('5 corrections');

	// The ending: approve, send (simulated), ask again, and get the answer.
	session.toutApprouver('F-plafond-repas');
	session.envoyerTout('F-plafond-repas');
	expect(guide(session)).toMatchObject({ temps: 2, action: { faire: 'demander', libelle: 'Reposer la question' } });
	await session.demander(`${session.faitChoisi!.sujet} ?`);
	expect(guide(session)).toMatchObject({ temps: 0, action: { faire: 'ouvrir', libelle: 'Voir le suivant' } });
});

it('says so when nothing is left to do', async () => {
	const session = creerSession(donnees);
	// Every contradiction of the data, whatever their number: decided, left half-way, then repaired.
	for (const fait of donnees.faits.filter(enConflit)) {
		await session.trancher(fait.id, fait.enonces[0].valeur);
		session.selectionner(null);
		expect(guide(session)).toMatchObject({ temps: 2, action: { faire: 'ouvrir' } });
		session.toutApprouver(fait.id);
		session.envoyerTout(fait.id);
	}
	expect(guide(session)).toMatchObject({ temps: 3, action: null });
	expect(guide(session).texte).toContain(`${session.approuve.pages.length} corrections de pages approuvées`);
	expect(guide(session).texte).toContain(`${session.approuve.personnes.length} personnes prévenues`);
});
