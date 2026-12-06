import { describe, expect, it } from 'vitest';
import { analyserImpact, appliquer, indexerRecus } from '../index.ts';
import { genererSynthese } from '../synthese.ts';
import type { RecuClasse } from '../types.ts';
import {
	celluleCsv, exporterCsv, exporterScenario, importerScenario, LIMITES_ECHANGE, rapportMarkdown, SCHEMA_SCENARIO
} from './echange.ts';
import { BIBLIOTHEQUE } from './scenarios.ts';

const modele = BIBLIOTHEQUE.find((m) => m.id === 'changement-prospectif')!;
const s = modele.construire();
const synthese = genererSynthese(s.donnees, s.resolution, { ...s.parametres, melange: { ...s.parametres.melange, sansDate: 0 } });
const recusValides = synthese.recus.filter((r) => r.fait === s.resolution.fait);
const json = exporterScenario({ ...s, recus: recusValides });
const echec = (texte: string) => {
	const r = importerScenario(texte);
	if (r.ok) throw new Error('import accepté à tort');
	return r.erreurs.join('\n');
};

describe('importerScenario', () => {
	it('fait l’aller-retour exact d’un scénario et de ses reçus', () => {
		const r = importerScenario(json);
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.scenario).toEqual({ ...s, recus: recusValides });
		expect(exporterScenario(r.scenario)).toBe(json);
		const sansRecus = importerScenario(exporterScenario({ ...s, parametres: null }));
		expect(sansRecus).toMatchObject({ ok: true, scenario: { parametres: null, recus: [] } });
	});

	it('rejette JSON mal formé, taille excessive et mauvaise version, avec un message utile', () => {
		expect(echec('{"schema": ')).toMatch(/^JSON invalide/);
		expect(echec('[]')).toMatch(/objet JSON/);
		expect(echec(JSON.stringify({ ...JSON.parse(json), schema: 'rappel.scenario/2' }))).toMatch(/rappel\.scenario\/2.*attendu rappel\.scenario\/1/);
		expect(echec(JSON.stringify({ donnees: {} }))).toMatch(/absente/);
		expect(echec(' '.repeat(LIMITES_ECHANGE.octets + 1))).toMatch(/trop volumineux/);
	});

	it('rejette __proto__, constructor et prototype à toute profondeur sans polluer Object', () => {
		const pollue = json.replace('"resolution":{', '"resolution":{"__proto__":{"pollue":true},');
		expect(echec(pollue)).toMatch(/Clés interdites : __proto__/);
		expect(echec(json.replace('"recus":[{', '"recus":[{"constructor":1,'))).toMatch(/constructor/);
		expect(echec(json.replace('"donnees":{', '"donnees":{"prototype":{},'))).toMatch(/prototype/);
		expect(({} as Record<string, unknown>).pollue).toBeUndefined();
	});

	it('valide strictement chaque partie et chaque reçu avec validerRecu', () => {
		const base = JSON.parse(json);
		const avec = (f: (o: typeof base) => void) => { const o = structuredClone(base); f(o); return JSON.stringify(o); };
		expect(echec(avec((o) => { o.extra = 1; }))).toMatch(/scénario\.extra : champ inconnu/);
		expect(echec(avec((o) => { o.resolution.valeur = '99'; }))).toMatch(/resolution\.valeur/);
		expect(echec(avec((o) => { o.resolution.decideLe = '2026-02-30'; }))).toMatch(/resolution\.decideLe/);
		expect(echec(avec((o) => { o.parametres.melange.correct = -1; }))).toMatch(/melange\.correct/);
		expect(echec(avec((o) => { delete o.parametres.melange.repete; }))).toMatch(/melange\.repete : champ manquant/);
		expect(echec(avec((o) => { o.recus[3].section = 'S-inconnue'; }))).toMatch(/recus\[3\] : Section inconnue/);
		expect(echec(avec((o) => { o.recus[0].origine = 'pirate'; }))).toMatch(/recus\[0\] : Origine/);
		const nombreuses = echec(avec((o) => { for (const r of o.recus) r.date = 'hier'; }));
		expect(nombreuses.split('\n')).toHaveLength(LIMITES_ECHANGE.erreurs + 1);
		expect(nombreuses).toMatch(/autre\(s\) erreur\(s\)/);
	});

	it('déclare la version du schéma en tête', () => {
		expect(JSON.parse(json).schema).toBe(SCHEMA_SCENARIO);
	});
});

describe('exporterCsv', () => {
	it('neutralise les cellules interprétables comme formules et respecte RFC 4180', () => {
		for (const piege of ['=SUM(A1)', '+1', '-2', '@cmd', '\tx', '\rx']) expect(celluleCsv(piege).replace(/^"/, '')).toMatch(/^'/);
		expect(celluleCsv('a "b", c')).toBe('"a ""b"", c"');
		expect(celluleCsv('ligne\nsuite')).toBe('"ligne\nsuite"');
		const [ligne] = analyserImpact(s.donnees, s.resolution, indexerRecus(recusValides.slice(0, 1)), new Set()).recus;
		const piegee: RecuClasse = { ...ligne, recu: { ...ligne.recu, question: '=HYPERLINK("http://x")', destinataire: '@moi' } };
		const csv = exporterCsv([piegee]);
		expect(csv.split('\r\n')[0]).toBe('id,fait,question,valeur_donnee,section,commit,destinataire,date,via,origine,classement,preuve');
		expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
		expect(csv).toContain(",'@moi,");
		expect(csv.endsWith('\r\n')).toBe(true);
	});
});

describe('rapportMarkdown', () => {
	it('rend décision, preuves, impact, remédiation, vérification, limites, et étiquette l’IA, sans nommer les destinataires', () => {
		const impact = analyserImpact(synthese.donnees, s.resolution, indexerRecus(synthese.recus), new Set());
		const ouvert = appliquer({ incidents: {}, journal: [] }, { type: 'ouvrir', resolution: s.resolution, impact }, '2026-12-06T08:00:00Z');
		if ('refus' in ouvert) throw new Error(ouvert.refus);
		const incident = Object.values(ouvert.registre.incidents)[0];
		const sans = rapportMarkdown({ incident, donnees: synthese.donnees });
		for (const titre of ['## Décision', '## Preuves', '## Impact', '## Remédiation', '## Vérification', '## Limites']) expect(sans).toContain(titre);
		expect(sans).toContain(`| Erronés (à corriger) | ${impact.compteurs.errone} |`);
		expect(sans).toContain('Prise d’effet : 2026-04-01');
		expect(sans).toContain('Vérification après décision non exécutée.');
		expect(sans).not.toContain('Analyse rédigée par IA');
		expect(sans).not.toMatch(/synth-\d{6}/);
		const avec = rapportMarkdown({
			incident, donnees: synthese.donnees,
			verification: [{ nom: 'Réponse', attendu: '3 jours', obtenu: '3 jours', ok: true, explication: '' }],
			rapport: { resume: 'Résumé *gras*', explication: 'x', hypotheses: [{ texte: 'Le guide est obsolète', preuves: ['section:a'], manquant: 'date', verification: 'demander' }], plan: [], prevention: [] }
		});
		expect(avec).toContain('## Analyse rédigée par IA');
		expect(avec).toContain('**Hypothèse** : Le guide est obsolète');
		expect(avec).toContain('Résumé \\*gras\\*');
		expect(avec).toContain('| Réponse | 3 jours | 3 jours | OK |');
	});
});
