import { describe, expect, it } from 'vitest';
import type { DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';
import { cle, ecrire, lire } from './sauvegarde.ts';
import { creerSession, type IA } from './session.svelte.ts';

function corpus(nom: string, ancienne = '20', courante = '28'): DonneesCerveau {
	const faitId = `F-${nom}-plafond`;
	const sectionAncienne: Section = {
		id: `S-${nom}-ancienne`, page: `Guide ${nom}`, titre: 'Plafond repas', url: '', commit: `${nom}-c1`,
		texte: `Plafond repas : ${ancienne} €.`
	};
	const sectionCourante: Section = {
		id: `S-${nom}-courante`, page: `Politique ${nom}`, titre: 'Plafond repas', url: '', commit: `${nom}-c2`,
		texte: `Plafond repas : ${courante} €.`
	};
	const fait: Fait = {
		id: faitId, sujet: `Plafond repas ${nom}`, unite: '€', verite: null, tranche_par: null,
		enonces: [
			{ section: sectionAncienne.id, valeur: ancienne, citation: sectionAncienne.texte },
			{ section: sectionCourante.id, valeur: courante, citation: sectionCourante.texte }
		]
	};
	return {
		fictif: true, noeuds: [], liens: [], faits: [fait], sections: [sectionAncienne, sectionCourante],
		recus: [{
			id: `R-${nom}-old`, question: `Plafond ${nom} ?`, fait: faitId, valeur_donnee: ancienne,
			section: sectionAncienne.id, destinataire: `personne-${nom}`, date: '2026-10-31', via: 'fixture'
		}],
		vues: []
	};
}

describe('independent Rappel lifecycle QA', () => {
	it('undoes and restores histories beyond 100 entries without truncation', () => {
		const session = creerSession(corpus('long'));
		let milieu = session.instantane;
		for (let index = 0; index < 128; index++) {
			session.ajouter('role', `Rôle QA ${index}`, 'qa', '', []);
			if (index === 63) milieu = session.instantane;
		}
		const complet = session.instantane;
		expect(session.journal).toHaveLength(128);
		expect(session.journal.at(-1)?.id).toBe('D-128');

		session.revenir('D-1');
		const retour = session.journal.at(-1)!;
		expect(retour).toMatchObject({ id: 'D-129', type: 'retour', vers: 'D-1' });
		expect(session.noeuds).toHaveLength(0);

		session.annuler(retour.id);
		expect(session.noeuds).toHaveLength(128);
		expect(session.journal.at(-1)).toMatchObject({ id: 'D-130', annule: 'D-129' });

		session.restaurer(milieu);
		expect(session.noeuds).toHaveLength(64);
		expect(session.journal).toHaveLength(64);
		session.restaurer(complet);
		expect(session.noeuds).toHaveLength(128);
		expect(session.journal).toHaveLength(128);
	});

	it('keeps restored sessions and saves isolated between independent corpora', async () => {
		const alpha = corpus('alpha', '20', '28');
		const beta = corpus('beta', '34', '47');
		const sessionAlpha = creerSession(alpha);
		const sessionBeta = creerSession(beta);

		await sessionAlpha.trancher('F-alpha-plafond', '28');
		const sauvegardeAlpha = ecrire(sessionAlpha.instantane, alpha);
		expect(cle(alpha)).not.toBe(cle(beta));
		expect(() => lire(sauvegardeAlpha, beta)).toThrow(/autre cerveau/);
		expect(sessionBeta.faits[0].verite).toBeNull();
		expect(sessionBeta.recus.map(({ id }) => id)).toEqual(['R-beta-old']);

		await sessionBeta.trancher('F-beta-plafond', '47');
		const instantaneBeta = lire(ecrire(sessionBeta.instantane, beta), beta);
		sessionBeta.restaurer(instantaneBeta);
		expect(sessionBeta.faits[0].verite).toBe('47');
		expect(Object.values(sessionBeta.registre.incidents).every((i) => i.fait === 'F-beta-plafond')).toBe(true);
		expect(sessionAlpha.faits[0].verite).toBe('28');
		expect(Object.values(sessionAlpha.registre.incidents).every((i) => i.fait === 'F-alpha-plafond')).toBe(true);
	});

	it('blocks approval and simulated delivery of an AI-chosen value until a human confirms it', async () => {
		const donnees = corpus('gate');
		const fait = donnees.faits[0];
		const appels: string[] = [];
		const ia: IA = {
			nom: 'mock offline',
			router: async () => {
				appels.push('router');
				return { fait: null, jetons: 0 };
			},
			rediger: async () => {
				appels.push('rediger');
				return 'Le plafond est 28 euros.';
			},
			agir: async () => {
				appels.push('agir');
				return {
					texte: 'Choix proposé.',
					propositions: [{ type: 'choix', fait: fait.id, valeur: '28', raison: 'source synthétique' }]
				};
			}
		};
		const session = creerSession(donnees, ia);
		session.autoriser('choix', true);
		await session.consulter('Choisir la valeur vérifiée.');
		await new Promise<void>((resolve) => setTimeout(resolve, 0));

		const decision = session.incidentChoisi!.resolution.decision!;
		expect(session.aConfirmer(fait.id)).toBe(decision);
		session.toutApprouver(fait.id);
		session.envoyerTout(fait.id);
		session.approuverPage(fait.id, 'S-gate-ancienne');
		expect(session.message).toMatch(/confirmer/i);
		expect(Object.values(session.registre.incidents[session.incidentChoisi!.id].corrections)
			.some((c) => c.etat === 'approuvee' || c.etat === 'envoyee_simulee')).toBe(false);

		session.confirmer(fait.id, 'qa-human');
		expect(session.journal.at(-1)).toMatchObject({ type: 'confirmation', par: 'qa-human', decision });
		expect(session.aConfirmer(fait.id)).toBeNull();
		session.toutApprouver(fait.id);
		session.envoyerTout(fait.id);
		expect(Object.values(session.registre.incidents[session.incidentChoisi!.id].corrections)
			.some((c) => c.etat === 'envoyee_simulee')).toBe(true);
		expect(appels).toEqual(['agir']);
	});
});
