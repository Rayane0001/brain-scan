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
		const modele = ia(async () => 'F-teletravail');
		const session = creerSession(donnees, modele);
		await session.demander('Quel est le plafond pour un repas ?');
		expect(modele.appels).toEqual([]);
		expect(session.echange).toMatchObject({ par: 'recherche', reponse: { refus: 'conflit' }, recu: null });
	});

	it('asks the model when the search finds nothing, and still reads the value from the engine', async () => {
		const session = creerSession(donnees, ia(async () => 'F-rotation-mdp'));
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
		const session = creerSession(donnees, ia(async () => null));
		session.trancher('F-plafond-repas', '28');
		expect(session.corrections.map((c) => c.valide)).toEqual([true, true]);
		expect(session.envois).toEqual([]);

		await session.reformuler('F-plafond-repas', 'S-frais-faq');
		expect(session.corrections[0]).toMatchObject({ parIA: true, valide: true, texte: 'Le plafond est de 28 € par repas.' });

		session.toutApprouver('F-plafond-repas');
		expect(session.compteurs).toMatchObject({ desynchronises: 0 });
		expect(session.envois).toHaveLength(session.aReparer.personnes.length);
		expect(session.envois[0].texte).toContain('28 €');
	});
});

describe('decisions', () => {
	it('records each choice in the journal and can reopen it, dropping its approvals', () => {
		const session = creerSession(donnees);
		session.trancher('F-plafond-repas', '28', 'resp-finance', ' note de service ');
		session.toutApprouver('F-plafond-repas');
		expect(session.journal).toMatchObject([
			{ type: 'choix', fait: 'F-plafond-repas', valeur: '28', ecartees: ['20'], par: 'resp-finance', note: 'note de service' }
		]);

		session.rouvrir('F-plafond-repas');
		expect(session.faitChoisi).toMatchObject({ verite: null, tranche_par: null });
		expect(session.compteurs).toMatchObject({ enConflit: 5, desynchronises: 0 });
		expect(session.journal.at(-1)).toMatchObject({ type: 'reouverture', valeur: '28' });

		session.trancher('F-plafond-repas', '28');
		expect(session.compteurs).toMatchObject({ desynchronises: 1 });
		expect(() => session.rouvrir('F-teletravail')).toThrow();
	});
});

describe('editing the graph', () => {
	it('adds a node with proposed links, each with its reason, and validates one', () => {
		const session = creerSession(donnees);
		const id = session.ajouter('outil', 'Gestionnaire de mots de passe');
		const proposes = session.liens.filter((l) => l.source === id);
		expect(proposes.length).toBeGreaterThan(0);
		expect(proposes.every((l) => !l.valide && l.raison?.startsWith('mots en commun'))).toBe(true);
		expect(proposes.map((l) => l.cible)).toContain('F-longueur-mdp');
		session.validerLien(id, proposes[0].cible);
		expect(session.liens.find((l) => l.source === id && l.cible === proposes[0].cible)?.valide).toBe(true);
		expect(session.selection).toBe(id);
	});

	it('deletes a hand-made node with its links, refuses a page or a fact, and undoes both ways', () => {
		const session = creerSession(donnees);
		const avant = session.liens.length;
		session.supprimer('E-finance');
		expect(session.noeuds.some((n) => n.id === 'E-finance')).toBe(false);
		expect(session.liens.length).toBeLessThan(avant);
		expect(() => session.supprimer('F-plafond-repas')).toThrow(/documents/);
		expect(() => session.supprimer('S-frais-faq')).toThrow(/documents/);

		const suppression = session.journal.at(-1)!;
		session.annuler(suppression.id);
		expect(session.noeuds.some((n) => n.id === 'E-finance')).toBe(true);
		expect(session.liens).toHaveLength(avant);
		expect(session.annulable(suppression)).toBe(false);
		expect(() => session.annuler(suppression.id)).toThrow();
	});

	it('undoes a choice, and a reload brings everything back', () => {
		const session = creerSession(donnees);
		session.trancher('F-plafond-repas', '28');
		session.ajouter('marche', 'Clients en déplacement');
		session.annuler('D-1');
		expect(session.faits.find((f) => f.id === 'F-plafond-repas')?.verite).toBeNull();

		const copie = creerSession(donnees);
		copie.restaurer(JSON.parse(JSON.stringify(session.instantane)));
		expect(copie.instantane).toEqual(session.instantane);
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
