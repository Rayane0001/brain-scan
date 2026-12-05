import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { creerSession, type IA } from './session.svelte.ts';

const ia = (router: IA['router']): IA & { appels: string[] } => {
	const appels: string[] = [];
	return {
		nom: 'modèle de test',
		appels,
		router: (question) => {
			appels.push(question);
			return router(question);
		},
		rediger: async () => 'Le plafond est de 28 € par repas.'
	};
};

describe('the assistant', () => {
	it('does not call the model when the search finds the fact', async () => {
		const modele = ia(async () => ({ fait: 'F-teletravail', jetons: 120 }));
		const session = creerSession(donnees, modele);
		await session.demander('Quel est le plafond pour un repas ?');
		expect(modele.appels).toEqual([]);
		expect(session.echange).toMatchObject({ par: 'recherche', reponse: { refus: 'conflit' }, recu: null });
	});

	it('asks the model when the search finds nothing, and still reads the value from the engine', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: 'F-rotation-mdp', jetons: 120 })));
		await session.demander('Tous les combien dois-je modifier mes identifiants ?');
		expect(session.echange).toMatchObject({ par: 'ia', reponse: { valeur: '90', unite: 'jours' } });
		expect(session.recus.at(-1)).toMatchObject({ id: session.echange?.recu, valeur_donnee: '90' });
		expect(session.selection).toBe('F-rotation-mdp');
	});

	it('shows the failure of the model instead of hiding it', async () => {
		const session = creerSession(
			donnees,
			ia(async () => {
				throw new Error('Le modèle est injoignable.');
			})
		);
		await session.demander('Tous les combien dois-je modifier mes identifiants ?');
		expect(session.echange).toMatchObject({ fait: null, panne: 'Le modèle est injoignable.' });
		expect(session.attente).toBe(false);
	});

	it('says it does not know when there is no model and no match', async () => {
		const session = creerSession(donnees);
		await session.demander('Quelle heure est-il ?');
		expect(session.echange).toMatchObject({ fait: null, reponse: null, panne: null });
	});
});

describe('repair', () => {
	it('proposes a checked fix per page and a note per person once approved', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: null, jetons: 120 })));
		session.trancher('F-plafond-repas', '28');
		expect(session.corrections.map((c) => c.valide)).toEqual([true, true]);
		expect(session.envois).toEqual([]);

		await session.reformuler('F-plafond-repas', 'S-frais-faq');
		expect(session.corrections[0]).toMatchObject({ parIA: true, valide: true, texte: 'Le plafond est de 28 € par repas.' });

		session.toutApprouver('F-plafond-repas');
		expect(session.compteurs).toMatchObject({ desynchronises: 0 });
		expect(session.envois).toHaveLength(session.aReparer.personnes.length);
		expect(session.envois[0].texte).toContain('28 €');
		// What was approved is also what the owners of the pages must carry over.
		expect(session.reports.map((c) => c.section.id).sort()).toEqual(['S-frais-faq', 'S-frais-guide']);
		expect(session.reports.every((c) => c.texte.includes('28'))).toBe(true);
	});
});

describe('a choice', () => {
	it('can be undone until a repair is approved, and the assistant refuses again', async () => {
		const session = creerSession(donnees);
		session.selectionner('F-plafond-repas');
		expect(session.choixAnnulable).toBe(false);

		session.trancher('F-plafond-repas', '20');
		expect(session.choixAnnulable).toBe(true);
		session.annulerChoix('F-plafond-repas');
		expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
		await session.demander('Quel est le plafond pour un repas ?');
		expect(session.echange).toMatchObject({ reponse: { refus: 'conflit' } });

		session.trancher('F-plafond-repas', '28');
		session.approuverPage('F-plafond-repas', session.corrections[0].enonce.section);
		expect(session.choixAnnulable).toBe(false);
		expect(() => session.annulerChoix('F-plafond-repas')).toThrow(/annulé/);
	});

	it('taken back, drops the rewording a model wrote for it', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: null, jetons: 120 })));
		session.trancher('F-plafond-repas', '28');
		await session.reformuler('F-plafond-repas', 'S-frais-faq');
		session.annulerChoix('F-plafond-repas');

		// The other value this time: the page that now needs fixing gets the fix written for this value.
		session.trancher('F-plafond-repas', '20');
		expect(session.corrections.map((c) => c.parIA)).toEqual([false]);
		expect(session.instantane.redigees).toEqual({});
	});

	it('handed back an earlier state, shows nothing left over from the one it leaves', async () => {
		const session = creerSession(donnees);
		const avant = session.instantane;
		session.trancher('F-plafond-repas', '28');
		await session.demander('Quel est le plafond pour un repas ?');
		expect(session.echange).toMatchObject({ reponse: { valeur: '28' } });

		session.reprendre(avant);
		expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
		expect(session).toMatchObject({ selection: null, echange: null, chemin: [], onde: null });
	});

	it('survives a reload: a new session takes over what the first one decided', () => {
		const avant = creerSession(donnees);
		avant.trancher('F-plafond-repas', '28');
		avant.toutApprouver('F-plafond-repas');
		avant.renommer('E-rh', 'Ressources humaines');

		const apres = creerSession(donnees);
		apres.reprendre(JSON.parse(JSON.stringify(avant.instantane)));
		expect(apres.compteurs).toEqual(avant.compteurs);
		expect(apres.envois).toEqual(avant.envois);
		expect(apres.noeuds.find((n) => n.id === 'E-rh')?.libelle).toBe('Ressources humaines');
	});
});

describe('nodes and links', () => {
	it('validates and removes a proposed link, but never a link read from the documents', () => {
		const session = creerSession(donnees);
		const propose = session.liens.find((l) => !l.valide)!;
		session.validerLien(propose.source, propose.cible);
		expect(session.liens.find((l) => l.source === propose.source && l.cible === propose.cible)?.valide).toBe(true);

		session.supprimerLien(propose.source, propose.cible);
		expect(session.liens).toHaveLength(donnees.liens.length - 1);

		const tire = session.liens.find((l) => l.type === 'enonce')!;
		expect(() => session.supprimerLien(tire.source, tire.cible)).toThrow(/documents/);
	});

	it('renames a node, links two nodes once, and resets everything', () => {
		const session = creerSession(donnees);
		session.renommer('E-rh', '  Ressources humaines ');
		expect(session.noeuds.find((n) => n.id === 'E-rh')?.libelle).toBe('Ressources humaines');
		expect(() => session.renommer('E-rh', ' ')).toThrow();

		session.lier('E-rh', 'E-finance');
		session.lier('E-finance', 'E-rh');
		expect(session.liens).toHaveLength(donnees.liens.length + 1);

		session.remettreAZero();
		expect(session.liens).toEqual(donnees.liens);
		expect(session.noeuds).toEqual(donnees.noeuds);
	});
});

describe('what the visit leaves to follow up', () => {
	it('names the teams owning the pages of a fact, and hands the fact over to them once', () => {
		const session = creerSession(donnees);
		const fait = session.faits.find((f) => f.id === 'F-longueur-mdp')!;
		expect(session.responsables(fait)).toEqual(['Équipe Sécurité', 'Équipe Informatique']);
		expect(session.equipe('S-frais-faq')).toBeNull();

		session.transmettre(fait.id);
		session.transmettre(fait.id);
		expect(session.transmissions).toHaveLength(1);
		expect(session.transmissions[0].texte).toMatch(/12 caractères.*14 caractères/);

		// Choosing the value settles it: nobody is still asked to choose.
		session.trancher(fait.id, '12');
		expect(session.transmissions).toEqual([]);
	});

	it('does not count an ownership link a human removed', () => {
		const session = creerSession(donnees);
		session.supprimerLien('S-rh-accord', 'E-rh');
		const fait = session.faits.find((f) => f.id === 'F-teletravail')!;
		expect(session.responsables(fait)).toEqual([]);
		expect(() => session.transmettre(fait.id)).toThrow(/responsable/);
	});

	it('keeps a flagged answer to check until a human confirms the value', async () => {
		const session = creerSession(donnees);
		expect(() => session.signaler()).toThrow();
		await session.demander('Délai de dépôt d\'une note de frais ?');
		session.signaler();
		session.signaler();
		expect(session.suivi.signalements).toMatchObject([{ fait: 'F-delai-notes', valeur: '30' }]);
		expect(session.signale('F-delai-notes')).toBe(true);

		session.confirmer('F-delai-notes');
		expect(session.signale('F-delai-notes')).toBe(false);
		expect(session.faits.find((f) => f.id === 'F-delai-notes')).toMatchObject({ verite: '30', tranche_par: 'visiteur' });
		expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
	});

	it('cannot flag a refusal, nor confirm a fact in conflict', async () => {
		const session = creerSession(donnees);
		await session.demander('Plafond repas en déplacement ?');
		expect(() => session.signaler()).toThrow();
		expect(() => session.confirmer('F-plafond-repas')).toThrow(/conflit/);
	});

	it('lists the questions nothing answers, once each, and not the outages', async () => {
		const session = creerSession(donnees);
		await session.demander('Quelle heure est-il ?');
		await session.demander('quelle heure est-il ?');
		expect(session.suivi.sansReponse).toEqual([{ question: 'Quelle heure est-il ?', fois: 2 }]);
		session.oublierQuestion('Quelle heure est-il ?');
		expect(session.suivi.sansReponse).toEqual([]);

		const enPanne = creerSession(
			donnees,
			ia(async () => {
				throw new Error('Le modèle est injoignable.');
			})
		);
		await enPanne.demander('Quelle heure est-il ?');
		expect(enPanne.suivi.sansReponse).toEqual([]);
	});

	it('counts how each answer was found, and the tokens only when a model was called', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: 'F-rotation-mdp', jetons: 120 })));
		await session.demander('Plafond repas en déplacement ?');
		expect(session.echange).toMatchObject({ par: 'recherche', jetons: 0 });
		await session.demander('Tous les combien dois-je modifier mes identifiants ?');
		expect(session.echange).toMatchObject({ par: 'ia', jetons: 120 });
		expect(session.suivi.usage).toEqual({ questions: 2, parModele: 1, jetons: 120 });

		const garde = JSON.parse(JSON.stringify(session.instantane));
		session.remettreAZero();
		expect(session.suivi.usage.questions).toBe(0);
		session.reprendre(garde);
		expect(session.suivi.usage.jetons).toBe(120);
	});
});
