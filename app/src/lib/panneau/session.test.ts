import { describe, expect, it, vi } from 'vitest';
import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
import type { Proposition } from '@brainscan/moteur/agent.ts';
import { creerSession, type IA } from './session.svelte.ts';

const raison = 'la page Frais le dit';
const PROPOSITIONS: Proposition[] = [
	{ type: 'ajout', genre: 'role', libelle: 'Contrôleur de gestion', liens: ['E-finance', 'P-remboursement'], raison },
	{ type: 'lien', source: 'E-rh', cible: 'P-remboursement', raison },
	{ type: 'suppression', noeud: 'P-incident', raison },
	{ type: 'choix', fait: 'F-plafond-repas', valeur: '28', raison }
];

const ia = (router: IA['router']): IA & { appels: string[] } => {
	const appels: string[] = [];
	return {
		nom: 'modèle de test',
		appels,
		router: (question) => {
			appels.push(question);
			return router(question);
		},
		rediger: async () => 'Le plafond est de 28 € par repas.',
		agir: async () => ({ texte: 'Quatre propositions.', propositions: PROPOSITIONS })
	};
};

describe('the assistant', () => {
	it('lets the model find the fact first, even one the words would match wrongly', async () => {
		// The words of « règlement 3.6 » once matched the team size; the model knows no fact answers it.
		const modele = ia(async () => ({ fait: null, jetons: 120 }));
		const session = creerSession(donnees, modele);
		await session.demander('Quel est le plafond pour un repas ?');
		expect(modele.appels).toEqual(['Quel est le plafond pour un repas ?']);
		expect(session.echange).toMatchObject({ par: 'ia', fait: null, panne: null });
	});

	it('uses the search without a model, offline, or when the model fails, the outage on screen', async () => {
		const modele = ia(async () => ({ fait: 'F-teletravail', jetons: 120 }));
		const horsLigne = creerSession(donnees, modele);
		await horsLigne.demander('Quel est le plafond pour un repas ?', 'visiteur', 'assistant intégré', true);
		expect(modele.appels).toEqual([]);
		expect(horsLigne.echange).toMatchObject({ par: 'recherche', reponse: { refus: 'conflit' }, recu: null });

		const enPanne = creerSession(donnees, ia(async () => Promise.reject(new Error('Le modèle est injoignable.'))));
		await enPanne.demander('Quel est le plafond pour un repas ?');
		expect(enPanne.echange).toMatchObject({ par: 'recherche', reponse: { refus: 'conflit' }, panne: 'Le modèle est injoignable.' });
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

	it('looks an article up by its number without the model, and keeps its other facts one tap away', async () => {
		const modele = ia(async () => ({ fait: null, jetons: 120 }));
		const session = creerSession(corpus.vca, modele);
		await session.demander('c quoi le règlement 3.6?');
		expect(modele.appels).toEqual([]);
		expect(session.echange).toMatchObject({ par: 'recherche', jetons: 0, fait: { id: 'F-vca-confirmation' }, autres: [] });
		await session.demander('que dit le 7.1 sur le 2e prix ?');
		expect(session.echange?.fait?.id).toBe('F-vca-prix-2');
		expect(session.echange?.autres.map((f) => f.id).sort()).toEqual(['F-vca-prix-1', 'F-vca-prix-3']);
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
		await session.trancher('F-plafond-repas', '28');
		expect(session.corrections.map((c) => c.valide)).toEqual([true, true]);
		expect(session.envois).toEqual([]);

		await session.reformuler('F-plafond-repas', 'S-frais-faq');
		expect(session.corrections[0]).toMatchObject({ parIA: true, valide: true, texte: 'Le plafond est de 28 € par repas.' });

		session.toutApprouver('F-plafond-repas');
		expect(session.envois).toEqual([]);
		expect(session.compteurs).toMatchObject({ desynchronises: 1 });
		session.envoyerTout('F-plafond-repas');
		expect(session.compteurs).toMatchObject({ desynchronises: 0 });
		expect(session.envois).toHaveLength(session.aReparer.personnes.length);
		expect(session.envois[0].texte).toContain('28 €');
		// What was approved is also what the owners of the pages must carry over.
		expect(session.reports.map((c) => c.section.id).sort()).toEqual(['S-frais-faq', 'S-frais-guide']);
		expect(session.reports.every((c) => c.texte.includes('28'))).toBe(true);
	});
});

describe('a choice', () => {
	it('reopened, takes the answer on screen away, makes the assistant refuse again and drops the rewording a model wrote', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: 'F-plafond-repas', jetons: 120 })));
		session.trancher('F-plafond-repas', '28');
		await session.reformuler('F-plafond-repas', 'S-frais-faq');
		session.toutApprouver('F-plafond-repas');
		await session.demander('Quel est le plafond pour un repas ?');
		expect(session.echange).toMatchObject({ reponse: { valeur: '28' } });

		session.rouvrir('F-plafond-repas');
		expect(session.echange).toBeNull();
		expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
		await session.demander('Quel est le plafond pour un repas ?');
		expect(session.echange).toMatchObject({ reponse: { refus: 'conflit' } });

		// The other value this time: the page that now needs fixing gets the fix written for this value.
		session.trancher('F-plafond-repas', '20');
		expect(session.corrections.every((c) => !c.parIA)).toBe(true);
		// The model's rewording for 28 went with the reopening: obsolete in the registry, in no outbox.
		const premier = Object.values(session.registre.incidents).find((i) => i.resolution.valeur === '28')!;
		expect(Object.values(premier.corrections).filter((c) => c.proposition?.mode === 'ia').map((c) => c.etat)).toEqual(['obsolete']);
		expect(session.reports.every((c) => !c.parIA)).toBe(true);
	});

	it('handed back an earlier state, shows nothing left over from the one it leaves', async () => {
		const session = creerSession(donnees);
		const avant = session.instantane;
		session.trancher('F-plafond-repas', '28');
		await session.demander('Quel est le plafond pour un repas ?');
		expect(session.echange).toMatchObject({ reponse: { valeur: '28' } });

		session.restaurer(avant);
		expect(session.compteurs).toEqual(creerSession(donnees).compteurs);
		expect(session).toMatchObject({ selection: null, echange: null, chemin: [], onde: null });
	});

	it('survives a reload: a new session takes over what the first one decided', () => {
		const avant = creerSession(donnees);
		avant.trancher('F-plafond-repas', '28');
		avant.toutApprouver('F-plafond-repas');
		avant.renommer('E-rh', 'Ressources humaines');

		const apres = creerSession(donnees);
		apres.restaurer(JSON.parse(JSON.stringify(avant.instantane)));
		expect(apres.compteurs).toEqual(avant.compteurs);
		expect(apres.envois).toEqual(avant.envois);
		expect(apres.noeuds.find((n) => n.id === 'E-rh')?.libelle).toBe('Ressources humaines');
	});
});

describe('decisions', () => {
	it('records each choice in the journal and can reopen it, dropping its approvals', () => {
		const session = creerSession(donnees);
		session.trancher('F-plafond-repas', '28', 'resp-finance', ' note de service ');
		session.toutApprouver('F-plafond-repas');
		expect(session.journal).toMatchObject([
			{ type: 'choix', fait: 'F-plafond-repas', valeur: '28', ecartees: ['20'], par: 'resp-finance', note: 'note de service' },
			{ type: 'approbation', fait: 'F-plafond-repas' }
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
		// Noise is not a gap in the documentation.
		await session.demander('a');
		await session.demander('<img src=x onerror=alert(1)>');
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
		await session.demander('Plafond repas en déplacement ?', 'visiteur', 'assistant intégré', true);
		expect(session.echange).toMatchObject({ par: 'recherche', jetons: 0 });
		await session.demander('Tous les combien dois-je modifier mes identifiants ?');
		expect(session.echange).toMatchObject({ par: 'ia', jetons: 120 });
		expect(session.suivi.usage).toEqual({ questions: 2, parModele: 1, jetons: 120 });

		const garde = JSON.parse(JSON.stringify(session.instantane));
		session.remettreAZero();
		expect(session.suivi.usage.questions).toBe(0);
		session.restaurer(garde);
		expect(session.suivi.usage.jetons).toBe(120);
	});
});

describe('the agent', () => {
	it('proposes without changing anything, then each proposal applies in one click and lands in the journal', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: null, jetons: 0 })));
		const avant = session.instantane;
		await session.consulter('range le cerveau');
		expect(session.conseil).toMatchObject({ texte: 'Quatre propositions.', panne: null });
		expect(session.instantane).toEqual(avant);

		for (const p of PROPOSITIONS) session.appliquer(p);
		const role = session.noeuds.find((n) => n.libelle === 'Contrôleur de gestion')!;
		expect(session.liens.filter((l) => l.source === role.id)).toEqual([
			{ source: role.id, cible: 'E-finance', type: 'depend', valide: true, raison },
			{ source: role.id, cible: 'P-remboursement', type: 'depend', valide: true, raison }
		]);
		expect(session.liens).toContainEqual({ source: 'E-rh', cible: 'P-remboursement', type: 'depend', valide: true, raison });
		expect(session.noeuds.some((n) => n.id === 'P-incident')).toBe(false);
		expect(session.faits.find((f) => f.id === 'F-plafond-repas')?.verite).toBe('28');
		expect(session.journal.map((e) => [e.type, e.note])).toEqual([
			['ajout', `proposé par l’IA : ${raison}`],
			['liaison', `proposé par l’IA : ${raison}`],
			['suppression', `proposé par l’IA : ${raison}`],
			['choix', `proposé par l’IA : ${raison}`]
		]);
	});

	it('refuses a proposal the brain has outgrown, and says why', () => {
		const session = creerSession(donnees, ia(async () => ({ fait: null, jetons: 0 })));
		session.appliquer(PROPOSITIONS[3]);
		expect(session.refus(PROPOSITIONS[3])).toMatch(/pas en conflit/);
		expect(() => session.appliquer(PROPOSITIONS[3])).toThrow(/pas en conflit/);
	});

	it('shows a model failure instead of proposals', async () => {
		const modele = { ...ia(async () => ({ fait: null, jetons: 0 })), agir: async () => Promise.reject(new Error('Le modèle est injoignable.')) };
		const session = creerSession(donnees, modele);
		await session.consulter('x');
		expect(session.conseil).toMatchObject({ propositions: [], panne: 'Le modèle est injoignable.' });
		expect(session.attente).toBe(false);
	});
});

describe('the history', () => {
	it('records every graph change, links and renames included, and can go back to before any entry, then forward again', () => {
		const session = creerSession(donnees);
		const depart = session.instantane;
		session.trancher('F-plafond-repas', '28');
		const id = session.ajouter('role', 'Contrôleur de gestion');
		session.lier(id, 'E-finance');
		session.renommer(id, 'Contrôleuse de gestion');
		session.supprimerLien(id, 'E-finance');
		session.supprimer('P-incident');
		expect(session.journal.map((e) => e.type)).toEqual(['choix', 'ajout', 'liaison', 'renommage', 'deliaison', 'suppression']);
		const apres = session.instantane;

		session.revenir('D-1');
		expect(session.journal.at(-1)).toMatchObject({ id: 'D-7', type: 'retour', vers: 'D-1' });
		// A node or link brought back comes back at the end of its list: compare contents, not order.
		const ids = (i: typeof depart) => [i.faits, i.noeuds.map((n) => `${n.id}:${n.libelle}`).sort(), i.liens.map((l) => `${l.source}>${l.cible}`).sort()];
		expect(ids(session.instantane)).toEqual(ids(depart));

		// Going back is itself undone: everything returns.
		session.annuler('D-7');
		expect(ids(session.instantane)).toEqual(ids(apres));
	});

	it('undoes one entry alone only while nothing later touched its subject', () => {
		const session = creerSession(donnees);
		const id = session.ajouter('role', 'Paie', 'visiteur', '', []);
		session.lier(id, 'E-rh');
		const [ajout, liaison] = session.journal;
		expect(session.annulable(ajout)).toBe(false);
		session.annuler(liaison.id);
		expect(session.annulable(ajout)).toBe(true);
		expect(() => session.annuler('D-1')).not.toThrow();
		expect(session.noeuds.some((n) => n.id === id)).toBe(false);
	});

	it('a validated link goes back to review when undone', () => {
		const session = creerSession(donnees);
		const id = session.ajouter('outil', 'Outil de notes de frais mobile');
		const propose = session.liens.find((l) => l.source === id && !l.valide)!;
		session.validerLien(propose.source, propose.cible);
		session.annuler(session.journal.at(-1)!.id);
		expect(session.liens.find((l) => l.source === id && l.cible === propose.cible)?.valide).toBe(false);
	});
});

describe('the agent, authorised', () => {
	it('applies alone the kinds of change it is allowed, leaves the others for a click, and records it as the AI', async () => {
		const session = creerSession(donnees, ia(async () => ({ fait: null, jetons: 0 })));
		session.autoriser('lien', true);
		session.autoriser('choix', true);
		await session.consulter('range');
		expect(session.conseil?.appliquees).toEqual([PROPOSITIONS[1], PROPOSITIONS[3]]);
		expect(session.faits.find((f) => f.id === 'F-plafond-repas')?.verite).toBe('28');
		expect(session.noeuds.some((n) => n.libelle === 'Contrôleur de gestion')).toBe(false);
		expect(session.journal.map((e) => [e.type, e.par])).toEqual([
			['liaison', 'IA'],
			['choix', 'IA']
		]);
		session.autoriser('choix', false);
		expect(session.autorise).toEqual(['lien']);
	});
});

describe('the agent removes a link', () => {
	it('whichever way the model named it, and the removal undoes like any other', () => {
		const session = creerSession(donnees);
		session.appliquer({ type: 'retrait', source: 'F-plafond-repas', cible: 'P-remboursement', raison: 'doublon' });
		expect(session.liens.some((l) => l.source === 'P-remboursement' && l.cible === 'F-plafond-repas')).toBe(false);
		expect(session.journal.at(-1)).toMatchObject({ type: 'deliaison', note: 'proposé par l’IA : doublon' });
		session.annuler('D-1');
		expect(session.liens).toContainEqual({ source: 'P-remboursement', cible: 'F-plafond-repas', type: 'depend', valide: true });
	});
});

describe('repairs in the history', () => {
	it('an approval undoes alone, and undoing a reopening brings back the repairs it dropped', async () => {
		const session = creerSession(donnees);
		await session.trancher('F-plafond-repas', '28');
		session.toutApprouver('F-plafond-repas');
		const approuve = session.approuve;
		const etats = () => Object.values(session.incidentChoisi!.corrections).map((c) => c.etat);
		const etatsApprouves = etats();
		expect(approuve.pages.length + approuve.personnes.length).toBeGreaterThan(0);
		// Nothing left to approve: no empty line in the journal.
		session.toutApprouver('F-plafond-repas');
		expect(session.journal).toHaveLength(2);

		for (let n = 0; n < 6; n++) {
			session.annuler(session.journal.at(-1)!.id);
			expect(session.approuve.pages).toEqual([]);
			expect(etats()).not.toContain('approuvee');
			session.annuler(session.journal.at(-1)!.id);
			expect(session.approuve).toEqual(approuve);
			expect(etats()).toEqual(etatsApprouves);
		}

		session.rouvrir('F-plafond-repas');
		expect(session.approuve).toEqual({ pages: [], personnes: [] });
		session.annuler(session.journal.at(-1)!.id);
		expect(session.faits.find((f) => f.id === 'F-plafond-repas')?.verite).toBe('28');
		expect(session.approuve).toEqual(approuve);
		expect(etats()).toEqual(etatsApprouves);
	});
});

describe('read-only Rappel context for the agent', () => {
	it('sends only relevant pseudonymised receipts and leaves the repair state untouched', async () => {
		const agir = vi.fn<IA['agir']>().mockResolvedValue({ texte: 'Résumé', propositions: [] });
		const session = creerSession(donnees, {
			nom: 'mock',
			agir,
			router: async () => ({ fait: null, jetons: 0 }),
			rediger: async () => ''
		});
		await session.consulter('Quels incidents ?');
		expect(agir.mock.calls[0][2]).toBeUndefined();
		await session.trancher('F-plafond-repas', '28', 'Décideur privé');
		const avant = session.instantane;
		await session.consulter('Quels incidents ?');
		const [, graphe, rappel] = agir.mock.calls[1];
		expect(rappel?.incidents.map((i) => i.fait)).toEqual(['F-plafond-repas']);
		expect(rappel?.recus.length).toBeGreaterThan(0);
		expect(rappel?.recus.every((r) =>
			r.fait === 'F-plafond-repas' && /^D[1-9]\d*$/.test(r.destinataire) && !('question' in r)
		)).toBe(true);
		expect(rappel?.incidents[0].resolution).not.toHaveProperty('par');
		expect(graphe.faits.every((f) => f.tranche_par === null)).toBe(true);
		expect(session.instantane).toEqual(avant);
	});
});
