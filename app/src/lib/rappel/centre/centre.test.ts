import { describe, expect, it } from 'vitest';
import { appliquer, type Impact, type RegistreRappel, type Resolution } from '@brainscan/moteur/rappel/index.ts';
import { cycleIncident, prochaineAction } from './cycle.ts';
import { paginer } from './liste.ts';

describe('paginer', () => {
	const items = Array.from({ length: 23 }, (_, i) => ({ id: i, nom: i % 2 ? `Impair ${i}` : `Pair ${i}` }));
	const texte = (x: { nom: string }) => x.nom;

	it('cuts pages and counts the whole result', () => {
		const p = paginer(items, { texte, page: 2, parPage: 10 });
		expect(p).toMatchObject({ total: 23, pages: 3, page: 2 });
		expect(p.lignes.map((x) => x.id)).toEqual([20, 21, 22]);
	});
	it('searches case-insensitively, filters, sorts, and clamps the page', () => {
		const p = paginer(items, { texte, recherche: ' IMPAIR ', filtre: (x) => x.id > 10, tri: (a, b) => b.id - a.id, page: 9, parPage: 4 });
		expect(p.total).toBe(6);
		expect(p.page).toBe(1);
		expect(p.lignes.map((x) => x.id)).toEqual([13, 11]);
	});
	it('refuses a nonsense page size', () => {
		expect(() => paginer(items, { texte, page: 0, parPage: 0 })).toThrow('parPage');
	});
});

describe('cycleIncident', () => {
	const resolution: Resolution = {
		fait: 'f', valeur: '28', par: 'test', decideLe: '2026-12-05', nature: 'correction', effetLe: null,
		valeurPrecedente: null, exceptions: [], version: 1
	};
	const recu = { id: 'r1', question: 'q', fait: 'f', valeur_donnee: '20', section: 's', destinataire: 'Ana', date: '2026-11-01', via: 'v', origine: 'synthetique' as const, commit: null };
	const impact: Impact = {
		fait: 'f', version: 1, pages: [], destinataires: ['Ana'],
		recus: [{ recu, classement: 'errone', preuve: 'p' }],
		compteurs: { errone: 1, perime: 0, exception: 0, incertain: 0, juste: 0, deja_corrige: 0, invalide: 0, doublons: 0 }
	};
	const ok = (r: ReturnType<typeof appliquer>): RegistreRappel => {
		if ('refus' in r) throw new Error(r.refus);
		return r.registre;
	};

	it('follows one incident from opening to closure', () => {
		let reg = ok(appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution, impact }, 't0'));
		const id = Object.keys(reg.incidents)[0];
		const cid = Object.keys(reg.incidents[id].corrections)[0];
		let c = cycleIncident(reg.incidents[id], reg, false);
		expect(c.courante).toBe(3);
		expect(prochaineAction(reg.incidents[id], c)).toBe('Rédiger 1 correction.');

		reg = ok(appliquer(reg, { type: 'proposer', id: cid, proposition: { objet: 'o', texte: 't', mode: 'secours' } }, 't1'));
		expect(cycleIncident(reg.incidents[id], reg, false).courante).toBe(5);
		reg = ok(appliquer(reg, { type: 'approuver', id: cid, version: 1 }, 't2'));
		c = cycleIncident(reg.incidents[id], reg, false);
		expect(c.courante).toBe(6);
		expect(prochaineAction(reg.incidents[id], c)).toBe('Lancer l’envoi simulé des corrections approuvées.');
		reg = ok(appliquer(reg, { type: 'envoyer', id: cid }, 't3'));
		expect(cycleIncident(reg.incidents[id], reg, false).courante).toBe(7);
		expect(cycleIncident(reg.incidents[id], reg, true).courante).toBe(8);
		reg = ok(appliquer(reg, { type: 'clore', incident: id }, 't4'));
		expect(cycleIncident(reg.incidents[id], reg, true)).toMatchObject({ courante: 9, remplace: false });
	});

	it('marks a taken-back decision as replaced, never as closed', () => {
		let reg = ok(appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution, impact }, 't0'));
		const id = Object.keys(reg.incidents)[0];
		reg = ok(appliquer(reg, { type: 'rouvrir', incident: id }, 't1'));
		const c = cycleIncident(reg.incidents[id], reg, false);
		expect(c.remplace).toBe(true);
		expect(c.faites[8]).toBe(false);
		expect(prochaineAction(reg.incidents[id], c)).toContain('Décision reprise');
	});
});
