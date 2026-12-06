import { describe, expect, it } from 'vitest';
import {
	analyserImpact, appliquer, BIBLIOTHEQUE, chronologie, genererSynthese, grapheImpact, indexerRecus,
	type Incident, type RecuClasse, type RegistreRappel
} from '@brainscan/moteur/rappel/index.ts';
import { analyses, avantApres, bandesChronologie, correctionDuRecu, valeurApplicable } from './affichage.ts';
import { disposer, modePourLargeur, preuveNoeud } from './graphe-vue.ts';
import { incidentActif, LIBELLES, type SourceRappel } from './source.ts';

function simulation(id: string): { source: SourceRappel; incident: Incident } {
	const s = BIBLIOTHEQUE.find((m) => m.id === id)!.construire();
	const synthese = genererSynthese(s.donnees, s.resolution, s.parametres);
	const impact = analyserImpact(synthese.donnees, s.resolution, indexerRecus(synthese.recus), new Set());
	const r = appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution: s.resolution, impact }, '2026-12-06T08:00:00Z');
	if ('refus' in r) throw new Error(r.refus);
	const source: SourceRappel = { genre: 'simulation', libelle: id, donnees: { ...synthese.donnees, liens: [] }, recus: synthese.recus, registre: r.registre };
	return { source, incident: incidentActif(source)! };
}
const prospectif = simulation('changement-prospectif');
const premier = (inc: Incident, c: RecuClasse['classement']) => inc.impact.recus.find((r) => r.classement === c)!;

describe('valeurApplicable et correctionDuRecu', () => {
	it('lit la valeur applicable dans le verdict et la décision, et dit inconnue sinon', () => {
		const { incident } = prospectif;
		const r = incident.resolution;
		expect(valeurApplicable(premier(incident, 'perime'), r)).toBe('2');
		expect(valeurApplicable(premier(incident, 'errone'), r)).toBe('3');
		expect(valeurApplicable(premier(incident, 'juste'), r)).toBe('3');
		expect(valeurApplicable(premier(incident, 'incertain'), r)).toBeNull();
		const avant = { ...premier(incident, 'errone'), recu: { ...premier(incident, 'errone').recu, date: '2026-01-10' } };
		expect(valeurApplicable(avant, r)).toBe('2');
		const sansDate = { ...avant, recu: { ...avant.recu, date: '' } };
		expect(valeurApplicable(sansDate, r)).toBeNull();
	});

	it('retrouve la correction qui couvre un reçu', () => {
		const { incident } = prospectif;
		const errone = premier(incident, 'errone');
		expect(correctionDuRecu(incident, errone.recu.id)).toMatchObject({ etat: 'a_rediger' });
		expect(correctionDuRecu(incident, premier(incident, 'juste').recu.id)).toBeNull();
	});
});

describe('incidentActif', () => {
	it('prend l’incident demandé, sinon le dernier ouvert, sinon rien', () => {
		const { source, incident } = prospectif;
		expect(incidentActif(source, incident.id)).toBe(incident);
		expect(incidentActif(source, 'absent')).toBe(incident);
		const vide: RegistreRappel = { incidents: {}, journal: [] };
		expect(incidentActif({ ...source, registre: vide })).toBeNull();
	});
});

describe('avantApres', () => {
	it('additionne exactement les compteurs du moteur', () => {
		const { incident, source } = prospectif;
		const a = avantApres(incident, source.donnees);
		const c = incident.impact.compteurs;
		expect(a.valeurs.reduce((s, v) => s + v.recus, 0)).toBe(incident.impact.recus.length);
		expect(a.valeurs.find((v) => v.decidee)?.valeur).toBe('3');
		expect(a.aCorriger).toEqual({ recus: c.errone, destinataires: incident.impact.destinataires.length });
		expect(a.incertains).toBe(c.incertain + c.invalide);
		expect(a.unite).toBe('jours');
		expect(a.personnes.faites).toBe(0);
		expect(a.personnes.total).toBe(a.aCorriger.destinataires);
		expect(a.pages.total).toBe(incident.impact.pages.length);
	});

	it('counts only unique, in-scope recipients in the notification denominator', () => {
		const { incident, source } = prospectif;
		const cible = incident.impact.destinataires[0];
		const correction = Object.values(incident.corrections).find((c) => c.cible.type === 'personne' && c.cible.destinataire === cible)!;
		const avecDoublonEtHorsScope = {
			...incident,
			corrections: {
				...incident.corrections,
				duplicate: { ...correction, id: 'duplicate', etat: 'envoyee_simulee' as const },
				outside: { ...correction, id: 'outside', cible: { type: 'personne' as const, destinataire: 'hors-impact', recus: [] }, etat: 'envoyee_simulee' as const }
			}
		};
		const a = avantApres(avecDoublonEtHorsScope, source.donnees);
		expect(a.personnes).toEqual({ total: incident.impact.destinataires.length, faites: 1 });
	});
});

describe('bandesChronologie', () => {
	it('range chaque réponse datée dans une bande et compte les autres à part', () => {
		const { incident, source } = prospectif;
		const evts = chronologie(incident.impact, incident.resolution, source.donnees.sections, incident);
		const v = bandesChronologie(evts, 24);
		const dans = v.bandes.reduce((s, b) => s + b.total, 0);
		expect(dans + v.sansDate.total).toBe(incident.impact.recus.length);
		expect(v.sansDate.total).toBeGreaterThan(0);
		expect(v.bandes).toHaveLength(24);
		expect(v.reperes.map((r) => r.genre)).toEqual(expect.arrayContaining(['effet', 'decision']));
		expect(v.reperes.every((r) => r.position >= 0 && r.position <= 1)).toBe(true);
		const effet = v.reperes.find((r) => r.genre === 'effet')!;
		// Every 'perime' answer sits in a period starting before the effective date, by the engine's own verdict.
		const avantEffet = v.bandes.filter((b) => b.du < effet.date);
		expect(avantEffet.reduce((s, b) => s + b.compteurs.perime, 0)).toBe(incident.impact.compteurs.perime);
	});

	it('ne place rien quand aucune date n’est connue', () => {
		const v = bandesChronologie([{ date: null, genre: 'reponse', ref: 'recu:a', classement: 'incertain', libelle: '' },
			{ date: null, genre: 'effet', ref: 'fait:x', libelle: 'Date d’effet inconnue' }], 10);
		expect(v).toMatchObject({ debut: null, bandes: [], effetInconnu: true, sansDate: { incertain: 1, total: 1 } });
		expect(() => bandesChronologie([], 0)).toThrow();
	});
});

describe('graphe et analyses', () => {
	it('chooses the accessible list on narrow screens until the user picks a view', () => {
		expect(modePourLargeur(390, 'graphe', false)).toBe('liste');
		expect(modePourLargeur(1440, 'liste', false)).toBe('graphe');
		expect(modePourLargeur(390, 'graphe', true)).toBe('graphe');
		expect(modePourLargeur(1440, 'liste', true)).toBe('liste');
	});

	it('place chaque nœud et chaque lien du graphe, et prouve chaque nœud', () => {
		const { incident, source } = prospectif;
		const g = grapheImpact(incident.impact, source.donnees, { maxGroupes: 12 });
		const d = disposer(g);
		expect(d.noeuds).toHaveLength(g.noeuds.length);
		expect(d.liens).toHaveLength(g.liens.length);
		expect(d.noeuds.every((n) => n.x > 0 && n.x < d.largeur && n.y > 0 && n.y < d.hauteur)).toBe(true);
		const faits = d.noeuds.filter((n) => n.genre === 'fait');
		const sections = d.noeuds.filter((n) => n.genre === 'section');
		expect(faits[0].x).toBeLessThan(sections[0].x);
		for (const n of g.noeuds) expect(preuveNoeud(n, incident, source.donnees).lignes.length).toBeGreaterThan(0);
		const section = g.noeuds.find((n) => n.genre === 'section')!;
		expect(preuveNoeud(section, incident, source.donnees).citations.length).toBeGreaterThan(0);
	});

	it('réordonne les colonnes pour éviter les croisements simples et garde la place des libellés', () => {
		const g = {
			noeuds: [
				{ id: 'assistant:a', genre: 'assistant' as const, libelle: 'Assistant A' },
				{ id: 'assistant:b', genre: 'assistant' as const, libelle: 'Assistant B' },
				{ id: 'groupe:b', genre: 'groupe_recus' as const, libelle: 'Group B' },
				{ id: 'groupe:a', genre: 'groupe_recus' as const, libelle: 'Group A label longer than before' }
			],
			liens: [
				{ source: 'assistant:a', cible: 'groupe:b', nature: 'provenance_verifiee' as const },
				{ source: 'assistant:b', cible: 'groupe:a', nature: 'provenance_verifiee' as const }
			]
		};
		const v = disposer(g);
		const y = new Map(v.noeuds.map((n) => [n.id, n.y]));
		expect(((y.get('assistant:a') as number) - (y.get('assistant:b') as number)) *
			((y.get('groupe:b') as number) - (y.get('groupe:a') as number))).toBeGreaterThan(0);
		// Every card fits in the drawing, and the columns leave room between them for the links.
		expect(v.noeuds.every((n) => n.x + v.carte <= v.largeur)).toBe(true);
		const xs = [...new Set(v.noeuds.map((n) => n.x))].sort((a, b) => a - b);
		expect(xs[1] - xs[0]).toBeGreaterThan(v.carte + 40);
	});

	it('analyse par verdict, source, assistant, fait, mois et statut avec les totaux du moteur', () => {
		const { incident, source } = prospectif;
		const a = analyses(incident, source.donnees, (c) => LIBELLES[c].court);
		expect(a.map((x) => x.par)).toEqual(['classement', 'section', 'via', 'fait', 'mois', 'statut']);
		for (const x of a.slice(0, 5)) expect(x.lignes.reduce((s, l) => s + l.total, 0)).toBe(incident.impact.recus.length);
		expect(a[0].lignes.find((l) => l.cle === 'errone')?.libelle).toBe('À corriger');
		expect(a[5].lignes.reduce((s, l) => s + l.total, 0)).toBe(Object.keys(incident.corrections).length);
	});
});
