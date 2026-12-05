import { describe, expect, it } from 'vitest';
import { donnees as nordia } from '@brainscan/moteur/donnees.ts';
import { conflits, verifier } from '@brainscan/moteur/moteur.ts';
import { analyserImpact, indexerRecus } from '../index.ts';
import { genererSynthese, VIA_SYNTHETIQUE } from '../synthese.ts';
import { gitlab } from './fixtures/gitlab.ts';
import { BIBLIOTHEQUE, scenarioGeneriqueDepuisFait, type ScenarioConstruit } from './scenarios.ts';

function executer(s: ScenarioConstruit) {
	const synthese = genererSynthese(s.donnees, s.resolution, s.parametres);
	const index = indexerRecus(synthese.recus);
	return { synthese, index, impact: analyserImpact(synthese.donnees, s.resolution, index, new Set()) };
}

describe('BIBLIOTHEQUE', () => {
	const parId = Object.fromEntries(BIBLIOTHEQUE.map((m) => [m.id, executer(m.construire())]));

	it('contient six cas indépendants, aux sources vérifiables et sans emprunt au cerveau publié', () => {
		expect(BIBLIOTHEQUE).toHaveLength(6);
		const faitsPublies = new Set([...nordia.faits, ...gitlab.faits].map((f) => f.id));
		const valeursVues = new Set<string>();
		for (const modele of BIBLIOTHEQUE) {
			const s = modele.construire();
			expect(s).toEqual(modele.construire());
			const [fait] = s.donnees.faits;
			expect(faitsPublies.has(fait.id)).toBe(false);
			for (const e of fait.enonces) expect(verifier(e, s.donnees.sections.find((x) => x.id === e.section)!)).toBe(true);
			expect(fait.enonces.some((e) => e.valeur === s.resolution.valeur)).toBe(true);
			valeursVues.add(`${fait.sujet}|${s.resolution.valeur}`);
		}
		expect(valeursVues.size).toBe(6);
	});

	it('montre dans le moteur réel ce que chaque cas illustre', () => {
		const c = (id: string) => parId[id].impact.compteurs;
		expect(c('erreur-historique').errone).toBeGreaterThan(100);
		expect(c('erreur-historique').perime).toBe(0);
		expect(c('changement-prospectif').perime).toBeGreaterThan(100);
		expect(c('changement-prospectif').errone).toBeGreaterThan(50);
		expect(c('exception-approuvee').exception).toBeGreaterThan(0);
		expect(parId['sources-conflictuelles'].impact.pages.map((p) => p.valeur).sort()).toEqual(['30', '60']);
		const manquante = parId['preuve-manquante'].impact;
		expect(manquante.compteurs.incertain).toBe(manquante.recus.length);
		expect(manquante.destinataires).toEqual([]);
		const doublons = parId['destinataires-doublons'].impact;
		expect(doublons.compteurs.doublons).toBeGreaterThan(50);
		expect(doublons.destinataires.length).toBeLessThan(doublons.compteurs.errone);
		for (const { synthese } of Object.values(parId)) expect(synthese.recus.every((r) => r.origine === 'synthetique')).toBe(true);
	});
});

describe('scenarioGeneriqueDepuisFait', () => {
	for (const [nom, corpus] of [['Nordia', nordia], ['GitLab', gitlab]] as const) {
		it(`construit un scénario pour chaque fait en conflit de ${nom}, sans inventer de date`, () => {
			const enConflit = conflits(corpus.faits);
			expect(enConflit.length).toBeGreaterThan(0);
			for (const fait of enConflit) {
				const valeur = fait.enonces[0].valeur;
				const s = scenarioGeneriqueDepuisFait(corpus, fait.id, { valeur, decideLe: '2026-12-06', taille: 300 });
				expect(s.resolution).toMatchObject({ fait: fait.id, valeur, nature: 'changement', effetLe: null, valeurPrecedente: null });
				expect(s.donnees.sections.every((x) => fait.enonces.some((e) => e.section === x.id))).toBe(true);
				const { synthese, impact } = executer(s);
				expect(synthese.recus.every((r) => r.origine === 'synthetique' && r.via === VIA_SYNTHETIQUE)).toBe(true);
				const commits = new Map(corpus.sections.map((x) => [x.id, x.commit]));
				expect(synthese.recus.filter((r) => commits.has(r.section)).every((r) => r.commit === commits.get(r.section))).toBe(true);
				// Without an effective date, nothing is called wrong: everything waits for a human.
				expect(impact.compteurs.incertain).toBe(impact.recus.length);
				expect(impact.destinataires).toEqual([]);
				expect(impact.pages.length).toBeGreaterThan(0);
			}
		});
	}

	it('accepte une correction explicite et refuse les entrées impossibles', () => {
		const [fait] = conflits(gitlab.faits);
		const autre = fait.enonces.find((e) => e.valeur !== fait.enonces[0].valeur)!.valeur;
		const s = scenarioGeneriqueDepuisFait(gitlab, fait.id, { valeur: fait.enonces[0].valeur, decideLe: '2026-12-06', nature: 'correction', taille: 200 });
		expect(executer(s).impact.compteurs.errone).toBeGreaterThan(0);
		expect(() => scenarioGeneriqueDepuisFait(gitlab, fait.id, { valeur: '999', decideLe: '2026-12-06' })).toThrow(/aucune source/);
		expect(() => scenarioGeneriqueDepuisFait(gitlab, fait.id, { valeur: autre, decideLe: 'hier' })).toThrow(/invalide/);
		const accorde = gitlab.faits.find((f) => !conflits([f]).length)!;
		expect(() => scenarioGeneriqueDepuisFait(gitlab, accorde.id, { valeur: accorde.enonces[0].valeur, decideLe: '2026-12-06' })).toThrow(/pas en conflit/);
		expect(() => scenarioGeneriqueDepuisFait(gitlab, 'absent', { valeur: '1', decideLe: '2026-12-06' })).toThrow(/inconnu/);
	});
});
