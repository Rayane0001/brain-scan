import { describe, expect, it } from 'vitest';
import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
import { enConflit } from '@brainscan/moteur/moteur.ts';
import type { Incident } from '@brainscan/moteur/rappel/index.ts';
import { ecrire, lire } from './sauvegarde.ts';
import { creerSession, type Session } from './session.svelte.ts';

const FAIT = 'F-plafond-repas';
const incidentsDe = (s: Session, fait = FAIT): Incident[] =>
	Object.values(s.registre.incidents).filter((i) => i.fait === fait).sort((a, b) => a.version - b.version);
const etats = (i: Incident) => Object.values(i.corrections).map((c) => c.etat);

describe('one decision lifecycle', () => {
	it('links each incident to its journal line, and an undone choice makes its undelivered repairs obsolete', async () => {
		const session = creerSession(donnees);
		await session.trancher(FAIT, '28', 'resp-finance', 'note de service');
		session.toutApprouver(FAIT);
		const [premier] = incidentsDe(session);
		const choix = session.journal.find((e) => e.type === 'choix')!;
		expect(premier.resolution).toMatchObject({ decision: choix.id, valeur: '28', par: 'resp-finance', decideLe: choix.date });
		expect(session.registre.journal.find((e) => e.type === 'ouvrir')?.decision).toBe(choix.id);
		expect(session.approuve.pages).toHaveLength(2);

		session.annuler(choix.id);
		const [ferme] = incidentsDe(session);
		expect(ferme.statut).toBe('clos');
		// Nothing had been sent yet: every correction, approved pages included, is obsolete.
		expect(etats(ferme).every((e) => e === 'obsolete')).toBe(true);
		const reouverture = session.journal.at(-1)!;
		expect(session.registre.journal.filter((e) => e.type === 'rouvrir').every((e) => e.decision === reouverture.id)).toBe(true);
		expect(session).toMatchObject({ incidentChoisi: null, corrections: [], reports: [], envois: [], approuve: { pages: [] } });
		expect(() => session.approuverPage(FAIT, 'S-frais-faq')).not.toThrow();
		expect(etats(incidentsDe(session)[0]).every((e) => e === 'obsolete')).toBe(true);

		// Undoing the reopening chooses again: a new incident version, its own journal line.
		session.annuler(reouverture.id);
		expect(incidentsDe(session).map((i) => [i.version, i.statut])).toEqual([[1, 'clos'], [2, 'ouvert']]);
		expect(incidentsDe(session)[1].resolution.decision).toBe(session.journal.at(-1)!.id);
	});

	it('keeps what was already sent when a choice is undone, and reopens the same way a rule change was decided', async () => {
		const session = creerSession(donnees);
		const options = { nature: 'changement' as const, effetLe: '2026-01-01', valeurPrecedente: '20', exceptions: [] };
		await session.trancher(FAIT, '28', 'visiteur', '', options);
		session.toutApprouver(FAIT);
		session.envoyerTout(FAIT);
		const envoyees = etats(incidentsDe(session)[0]).filter((e) => e === 'envoyee_simulee').length;
		session.rouvrir(FAIT);
		expect(etats(incidentsDe(session)[0]).filter((e) => e === 'envoyee_simulee')).toHaveLength(envoyees);

		session.annuler(session.journal.at(-1)!.id);
		expect(incidentsDe(session)[1].resolution).toMatchObject(options);
	});

	it('takes an applied agent proposal through the same path as a choice by hand', async () => {
		const session = creerSession(donnees);
		session.appliquer({ type: 'choix', fait: FAIT, valeur: '28', raison: 'la page Frais le dit' });
		const [incident] = incidentsDe(session);
		expect(incident.resolution.decision).toBe(session.journal.at(-1)!.id);
		expect(session.journal.at(-1)).toMatchObject({ type: 'choix', note: 'proposé par l’IA : la page Frais le dit' });
	});

	it('refuses a rule change without a date, and then records nothing', () => {
		const session = creerSession(donnees);
		session.trancher(FAIT, '28', 'visiteur', '', { nature: 'changement', effetLe: null, valeurPrecedente: null, exceptions: [] });
		expect(session.message).toMatch(/date/);
		expect(session).toMatchObject({ journal: [], registre: { incidents: {} } });
		expect(session.faits.find((f) => f.id === FAIT)?.verite).toBeNull();
	});
});

describe('saving and restoring', () => {
	it('brings the Rappel registry back through a save, with the same repairs and outbox', async () => {
		const avant = creerSession(donnees);
		await avant.trancher(FAIT, '28');
		avant.toutApprouver(FAIT);
		avant.envoyerTout(FAIT);
		await avant.demander('Quel est le plafond pour un repas ?');

		const apres = creerSession(donnees);
		apres.restaurer(lire(ecrire(avant.instantane, donnees), donnees));
		expect(apres.instantane).toEqual(JSON.parse(JSON.stringify(avant.instantane)));
		expect(apres.compteurs).toEqual(avant.compteurs);
		expect(apres.envois).toEqual(avant.envois);
		expect(apres.recus.at(-1)).toMatchObject({ origine: 'session' });

		// The answers before the decision are replayed from the saved journal: the check still runs, and the recall can be closed.
		apres.selectionner(FAIT);
		apres.verifier();
		expect(apres.message).toBeNull();
		expect(apres.resultatsVerification).toHaveLength(donnees.faits.length + 1);
		expect(apres.resultatsVerification.every((r) => r.ok)).toBe(true);
	});

	it('does not report a later human decision on another fact as a gap', async () => {
		const session = creerSession(donnees);
		await session.trancher(FAIT, '28');
		await session.trancher('F-teletravail', '3');
		session.selectionner(FAIT);
		session.verifier();
		expect(session.resultatsVerification.filter((r) => !r.ok)).toEqual([]);
		// A fact nobody touched is still compared with its answer before the decision.
		expect(session.resultatsVerification.find((r) => r.nom === 'F-plafond-hotel')).toMatchObject({ ok: true, attendu: 'Refus pour conflit' });
	});

	it('restores the state kept before the tour, Rappel included, and drops a draft still on its way', async () => {
		const session = creerSession(donnees);
		const avant = session.instantane;
		const brouillons = session.trancher(FAIT, '28');
		session.restaurer(avant);
		await brouillons;
		expect(session.registre).toEqual({ incidents: {}, journal: [] });
		expect(session).toMatchObject({ redactions: new Set(), raisons: {}, journal: [] });
	});
});

describe('corpora', () => {
	it('never lets a Rappel state cross from one corpus to another', async () => {
		const nordia = creerSession(corpus.nordia);
		await nordia.trancher(FAIT, '28');
		const sauvegarde = ecrire(nordia.instantane, corpus.nordia);
		expect(() => lire(sauvegarde, corpus.gitlab)).toThrow(/autre cerveau/);

		// Even a save claiming this brain is refused when its incidents name facts this brain does not have.
		const gitlab = creerSession(corpus.gitlab);
		const melange = { ...JSON.parse(ecrire(gitlab.instantane, corpus.gitlab)), registre: nordia.registre };
		expect(() => lire(JSON.stringify(melange), corpus.gitlab)).toThrow(/autre cerveau/);

		// A session is one corpus: the other one starts with an empty registry and its own receipts only.
		expect(gitlab.registre.incidents).toEqual({});
		const conflit = corpus.gitlab.faits.find(enConflit)!;
		await gitlab.trancher(conflit.id, conflit.enonces[0].valeur);
		expect(Object.values(gitlab.registre.incidents).every((i) => i.fait === conflit.id)).toBe(true);
		expect(gitlab.recus.every((r) => corpus.gitlab.faits.some((f) => f.id === r.fait))).toBe(true);
		expect(Object.keys(nordia.registre.incidents)).toHaveLength(1);
	});
});

describe('the history and the AI', () => {
	it('going back before a choice makes its undelivered repairs obsolete, and undoing the return reopens consistently', async () => {
		const session = creerSession(donnees);
		await session.trancher(FAIT, '28');
		session.toutApprouver(FAIT);
		const id = session.ajouter('role', 'Contrôleur de gestion');
		session.revenir('D-1');
		expect(session.noeuds.some((n) => n.id === id)).toBe(false);
		const [premier] = incidentsDe(session);
		expect(premier.statut).toBe('clos');
		expect(etats(premier).every((e) => e === 'obsolete')).toBe(true);
		const retour = session.journal.at(-1)!;
		expect(new Set(session.registre.journal.filter((e) => e.type === 'rouvrir').map((e) => e.decision))).toEqual(new Set([retour.id]));
		expect(session.approuve.pages).toEqual([]);

		// Undoing the return: the value is back, as a new incident version linked to the undo, with the applicable approvals restored.
		await session.annuler(retour.id);
		const [, second] = incidentsDe(session);
		expect(second).toMatchObject({ version: 2, statut: 'ouvert', resolution: { valeur: '28', decision: session.journal.at(-1)!.id } });
		expect(etats(second)).toEqual(['approuvee', 'approuvee', 'approuvee', 'approuvee', 'approuvee']);
		expect(session.faits.find((f) => f.id === FAIT)?.verite).toBe('28');
		expect(session.noeuds.some((n) => n.id === id)).toBe(true);
	});

	it('approving a model patch records the text the human saw, and refuses one the passage check rejects', async () => {
		const session = creerSession(donnees);
		await session.trancher(FAIT, '28');
		const page = () => Object.values(incidentsDe(session)[0].corrections).find((c) => c.cible.type === 'page')!;
		const cible = page().cible as { type: 'page'; section: string };
		const section = donnees.sections.find((s) => s.id === cible.section)!;
		const citation = donnees.faits.find((f) => f.id === FAIT)!.enonces.find((e) => e.section === section.id)!.citation;
		const patch = (propose: string) => ({ section: section.id, commit: section.commit, original: citation, propose });
		const secours = page().proposition!.texte;

		session.approuverCorrectif(page(), patch(`20 € ou 28 € ${citation.replace(/^\S+ \S+ ?/, '')}`), 'ia');
		expect(session.message).toMatch(/contrôle du passage/);
		expect(page()).toMatchObject({ etat: 'proposee', proposition: { texte: secours, mode: 'secours' } });

		session.approuverCorrectif(page(), patch('au plus 28 € le repas'), 'ia');
		expect(session.message).toBeNull();
		expect(page()).toMatchObject({ etat: 'approuvee', proposition: { texte: section.texte.replace(citation, 'au plus 28 € le repas'), mode: 'ia' } });
		expect(session.journal.at(-1)).toMatchObject({ type: 'approbation' });

		// A fallback patch is the draft already in the session: it is approved as it stands.
		const autre = creerSession(donnees);
		await autre.trancher(FAIT, '28');
		const brouillon = Object.values(incidentsDe(autre)[0].corrections).find((c) => c.cible.type === 'page')!;
		autre.approuverCorrectif(brouillon, patch(citation.replace('20', '28')), 'secours');
		expect(incidentsDe(autre)[0].corrections[brouillon.id]).toMatchObject({ etat: 'approuvee', proposition: { mode: 'secours' } });
	});

	it('lets the AI choose alone where allowed, but no repair is approved or sent until a human confirms', async () => {
		const ia = {
			nom: 'modèle de test',
			router: async () => ({ fait: null, jetons: 0 }),
			rediger: async () => '',
			agir: async () => ({ texte: '', propositions: [{ type: 'choix' as const, fait: FAIT, valeur: '28', raison: 'page de référence' }] })
		};
		const session = creerSession(donnees, ia);
		session.autoriser('choix', true);
		await session.consulter('tranche');
		// The impact is computed at once, deterministically; the drafts wait for the human.
		const [incident] = incidentsDe(session);
		expect(incident.resolution).toMatchObject({ par: 'IA', valeur: '28' });
		expect(incident.impact.pages.length).toBeGreaterThan(0);
		await new Promise((r) => setTimeout(r));
		expect(session.aConfirmer(FAIT)).toBe(incident.resolution.decision);

		session.toutApprouver(FAIT);
		session.envoyerTout(FAIT);
		session.approuverPage(FAIT, incident.impact.pages[0].section);
		expect(session.message).toMatch(/confirmer/);
		expect(etats(incidentsDe(session)[0]).some((e) => e === 'approuvee' || e === 'envoyee_simulee')).toBe(false);

		session.confirmer(FAIT);
		expect(session.journal.at(-1)).toMatchObject({ type: 'confirmation', par: 'visiteur', decision: incident.resolution.decision });
		expect(session.aConfirmer(FAIT)).toBeNull();
		session.toutApprouver(FAIT);
		expect(etats(incidentsDe(session)[0])).toContain('approuvee');

		// Undoing the confirmation locks the repairs again.
		session.annuler(session.journal.find((e) => e.type === 'confirmation')!.id);
		expect(session.aConfirmer(FAIT)).toBe(incident.resolution.decision);
		session.envoyerTout(FAIT);
		expect(etats(incidentsDe(session)[0])).not.toContain('envoyee_simulee');
	});
});
