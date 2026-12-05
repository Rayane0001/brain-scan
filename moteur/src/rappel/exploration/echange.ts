import type { DonneesCerveau, Fait } from '../../types.ts';
import { jourISO, validerRecu } from '../provenance.ts';
import { categories } from '../synthese.ts';
import type { Classement, EtatCorrection, Incident, RecuClasse, RecuTrace, Resolution, ResultatVerification } from '../types.ts';
import { progression } from '../workflow.ts';
import type { ParametresSynthese } from './scenarios.ts';

export const SCHEMA_SCENARIO = 'rappel.scenario/1';
export const LIMITES_ECHANGE = Object.freeze({
	octets: 2 * 1024 * 1024, recus: 200_000, faits: 1000, sections: 5000, enonces: 200, exceptions: 1000, texte: 100_000, champ: 1024, erreurs: 20
});
type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;
export type ScenarioEchange = { donnees: Corpus; resolution: Resolution; parametres: ParametresSynthese | null; recus: RecuTrace[] };

export function exporterScenario(s: { donnees: Corpus; resolution: Resolution; parametres: ParametresSynthese | null; recus?: readonly RecuTrace[] }): string {
	return JSON.stringify({ schema: SCHEMA_SCENARIO, donnees: s.donnees, resolution: s.resolution, parametres: s.parametres, recus: s.recus ?? [] });
}

const interdites = new Set(['__proto__', 'constructor', 'prototype']);
type Lecteur = { erreurs: string[] };
const estObjet = (v: unknown): v is Record<string, unknown> =>
	!!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

function objet(l: Lecteur, v: unknown, chemin: string, cles: readonly string[]): Record<string, unknown> | null {
	if (!estObjet(v)) return void l.erreurs.push(`${chemin} : objet attendu.`), null;
	for (const k of Object.keys(v)) if (!cles.includes(k)) l.erreurs.push(`${chemin}.${k} : champ inconnu.`);
	for (const k of cles) if (!Object.hasOwn(v, k)) l.erreurs.push(`${chemin}.${k} : champ manquant.`);
	return v;
}
function chaine(l: Lecteur, v: unknown, chemin: string, max: number = LIMITES_ECHANGE.champ, nul = false): void {
	if (nul && v === null) return;
	if (typeof v !== 'string') l.erreurs.push(`${chemin} : texte${nul ? ' ou null' : ''} attendu.`);
	else if (v.length > max) l.erreurs.push(`${chemin} : plus de ${max} caractères.`);
}
function tableau(l: Lecteur, v: unknown, chemin: string, max: number): unknown[] {
	if (!Array.isArray(v)) return l.erreurs.push(`${chemin} : tableau attendu.`), [];
	if (v.length > max) return l.erreurs.push(`${chemin} : plus de ${max} éléments.`), [];
	return v;
}
function jour(l: Lecteur, v: unknown, chemin: string, nul = false): void {
	if (nul && v === null) return;
	if (!jourISO(v) || (v as string).length !== 10) l.erreurs.push(`${chemin} : date AAAA-MM-JJ${nul ? ' ou null' : ''} attendue.`);
}

function lireCorpus(l: Lecteur, v: unknown): void {
	const d = objet(l, v, 'donnees', ['faits', 'sections']);
	if (!d) return;
	const sections = new Set<string>();
	tableau(l, d.sections, 'donnees.sections', LIMITES_ECHANGE.sections).forEach((s, i) => {
		const c = `donnees.sections[${i}]`;
		const o = objet(l, s, c, ['id', 'page', 'titre', 'url', 'commit', 'texte']);
		if (!o) return;
		for (const k of ['id', 'page', 'titre', 'url', 'commit']) chaine(l, o[k], `${c}.${k}`);
		chaine(l, o.texte, `${c}.texte`, LIMITES_ECHANGE.texte);
		if (sections.has(o.id as string)) l.erreurs.push(`${c}.id : identifiant en double.`);
		sections.add(o.id as string);
	});
	const faits = new Set<string>();
	tableau(l, d.faits, 'donnees.faits', LIMITES_ECHANGE.faits).forEach((f, i) => {
		const c = `donnees.faits[${i}]`;
		const o = objet(l, f, c, ['id', 'sujet', 'unite', 'enonces', 'verite', 'tranche_par']);
		if (!o) return;
		for (const k of ['id', 'sujet', 'unite']) chaine(l, o[k], `${c}.${k}`);
		chaine(l, o.verite, `${c}.verite`, undefined, true);
		chaine(l, o.tranche_par, `${c}.tranche_par`, undefined, true);
		if (faits.has(o.id as string)) l.erreurs.push(`${c}.id : identifiant en double.`);
		faits.add(o.id as string);
		tableau(l, o.enonces, `${c}.enonces`, LIMITES_ECHANGE.enonces).forEach((e, j) => {
			const oe = objet(l, e, `${c}.enonces[${j}]`, ['section', 'valeur', 'citation']);
			if (oe) for (const k of ['section', 'valeur', 'citation']) chaine(l, oe[k], `${c}.enonces[${j}].${k}`);
		});
	});
}

function lireResolution(l: Lecteur, v: unknown, faits: readonly Fait[]): void {
	const r = objet(l, v, 'resolution', ['fait', 'valeur', 'par', 'decideLe', 'nature', 'effetLe', 'valeurPrecedente', 'exceptions', 'version']);
	if (!r) return;
	for (const k of ['fait', 'valeur', 'par']) chaine(l, r[k], `resolution.${k}`);
	jour(l, r.decideLe, 'resolution.decideLe');
	jour(l, r.effetLe, 'resolution.effetLe', true);
	chaine(l, r.valeurPrecedente, 'resolution.valeurPrecedente', undefined, true);
	if (r.nature !== 'correction' && r.nature !== 'changement') l.erreurs.push('resolution.nature : « correction » ou « changement » attendu.');
	if (r.nature === 'correction' && (r.effetLe !== null || r.valeurPrecedente !== null)) {
		l.erreurs.push('resolution : une correction n’a ni date d’effet ni valeur précédente.');
	}
	if (!Number.isInteger(r.version) || (r.version as number) < 1) l.erreurs.push('resolution.version : entier ≥ 1 attendu.');
	tableau(l, r.exceptions, 'resolution.exceptions', LIMITES_ECHANGE.exceptions).forEach((e, i) => {
		const o = objet(l, e, `resolution.exceptions[${i}]`, ['destinataire', 'valeur', 'motif']);
		if (o) for (const k of ['destinataire', 'valeur', 'motif']) chaine(l, o[k], `resolution.exceptions[${i}].${k}`);
	});
	const fait = Array.isArray(faits) ? faits.find((f) => estObjet(f) && f.id === r.fait) : undefined;
	if (!fait) l.erreurs.push(`resolution.fait : fait absent du scénario (${String(r.fait)}).`);
	else if (!Array.isArray(fait.enonces) || !(fait.enonces as unknown[]).some((e) => estObjet(e) && e.valeur === r.valeur)) {
		l.erreurs.push('resolution.valeur : aucune source du fait n’énonce cette valeur.');
	}
}

function lireParametres(l: Lecteur, v: unknown): void {
	if (v === null) return;
	const p = objet(l, v, 'parametres', ['graine', 'taille', 'melange']);
	if (!p) return;
	if (!Number.isInteger(p.graine)) l.erreurs.push('parametres.graine : entier attendu.');
	if (!Number.isInteger(p.taille) || (p.taille as number) < 0 || (p.taille as number) > LIMITES_ECHANGE.recus) {
		l.erreurs.push(`parametres.taille : entier entre 0 et ${LIMITES_ECHANGE.recus} attendu.`);
	}
	const m = objet(l, p.melange, 'parametres.melange', categories);
	if (m) for (const c of categories) {
		if (typeof m[c] !== 'number' || !Number.isFinite(m[c]) || (m[c] as number) < 0) l.erreurs.push(`parametres.melange.${c} : nombre ≥ 0 attendu.`);
	}
}

/** Strict: nothing is returned unless every part validates. Receipts go through the engine's own `validerRecu`. */
export function importerScenario(texte: string): { ok: true; scenario: ScenarioEchange } | { ok: false; erreurs: string[] } {
	if (typeof texte !== 'string') return { ok: false, erreurs: ['Le contenu importé doit être du texte.'] };
	const octets = new TextEncoder().encode(texte).length;
	if (octets > LIMITES_ECHANGE.octets) {
		return { ok: false, erreurs: [`Fichier trop volumineux : ${octets} octets (maximum ${LIMITES_ECHANGE.octets}).`] };
	}
	const clesInterdites = new Set<string>();
	let brut: unknown;
	try {
		brut = JSON.parse(texte, (k, v) => (interdites.has(k) && clesInterdites.add(k), v));
	} catch (e) {
		return { ok: false, erreurs: [`JSON invalide : ${e instanceof Error ? e.message : String(e)}`] };
	}
	if (clesInterdites.size) return { ok: false, erreurs: [`Clés interdites : ${[...clesInterdites].join(', ')}.`] };
	if (!estObjet(brut)) return { ok: false, erreurs: ['Le scénario doit être un objet JSON.'] };
	if (brut.schema !== SCHEMA_SCENARIO) {
		return { ok: false, erreurs: [`Version de schéma non prise en charge : ${JSON.stringify(brut.schema) ?? 'absente'} (attendu ${SCHEMA_SCENARIO}).`] };
	}

	const l: Lecteur = { erreurs: [] };
	const racine = objet(l, brut, 'scénario', ['schema', 'donnees', 'resolution', 'parametres', 'recus']);
	if (racine) {
		lireCorpus(l, racine.donnees);
		const faits = estObjet(racine.donnees) && Array.isArray(racine.donnees.faits) ? racine.donnees.faits as Fait[] : [];
		lireResolution(l, racine.resolution, faits);
		lireParametres(l, racine.parametres);
		const recus = tableau(l, racine.recus, 'recus', LIMITES_ECHANGE.recus);
		if (!l.erreurs.length) {
			const donnees = racine.donnees as Corpus;
			for (let i = 0; i < recus.length && l.erreurs.length <= LIMITES_ECHANGE.erreurs; i++) {
				const v = validerRecu(recus[i], donnees);
				if (!v.ok) l.erreurs.push(`recus[${i}] : ${v.raison}`);
			}
		}
	}
	if (l.erreurs.length) {
		const reste = l.erreurs.length - LIMITES_ECHANGE.erreurs;
		return { ok: false, erreurs: reste > 0 ? [...l.erreurs.slice(0, LIMITES_ECHANGE.erreurs), `… et ${reste} autre(s) erreur(s).`] : l.erreurs };
	}
	const { donnees, resolution, parametres, recus } = brut as unknown as ScenarioEchange;
	return { ok: true, scenario: { donnees, resolution, parametres, recus } };
}

const colonnes = ['id', 'fait', 'question', 'valeur_donnee', 'section', 'commit', 'destinataire', 'date', 'via', 'origine'] as const;

/** RFC 4180, CRLF. A cell a spreadsheet would read as a formula is prefixed with a quote. */
export function celluleCsv(v: unknown): string {
	let t = v === null || v === undefined ? '' : String(v);
	if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
	return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

export function exporterCsv(lignes: readonly RecuClasse[]): string {
	const entete = [...colonnes, 'classement', 'preuve'];
	const corps = lignes.map(({ recu, classement, preuve }) =>
		[...colonnes.map((c) => (Object.hasOwn(recu, c) ? recu[c] : '')), classement, preuve].map(celluleCsv).join(','));
	return [entete.join(','), ...corps].join('\r\n') + '\r\n';
}

/** Structural copy of the intelligence report contract, so this module does not depend on the AI layer. */
export type RapportAffichable = {
	resume: string;
	explication: string;
	hypotheses: { texte: string; preuves: string[]; manquant: string; verification: string }[];
	plan: { type: string; cible: string; raison: string }[];
	prevention: { texte: string; preuves: string[] }[];
};

const md = (v: unknown) => String(v ?? '').replace(/[\\`*_{}[\]<>|#~]/g, '\\$&').replace(/\r\n|\r|\n/g, ' ');
const libelleClassement: Record<Classement, string> = {
	errone: 'Erronés (à corriger)', perime: 'Périmés (justes à l’époque)', exception: 'Exceptions préservées',
	incertain: 'Incertains (revue humaine)', juste: 'Justes', deja_corrige: 'Déjà corrigés', invalide: 'Invalides (revue humaine)'
};
const libelleEtat: Record<EtatCorrection, string> = {
	a_rediger: 'À rédiger', proposee: 'Proposées', approuvee: 'Approuvées', envoyee_simulee: 'Envoyées (simulation)',
	rejetee: 'Rejetées', revue_manuelle: 'En revue manuelle', obsolete: 'Obsolètes'
};

/** Human-readable incident report. Counts come from the engine; any AI part is labelled as such. Recipients are counted, never named. */
export function rapportMarkdown(entree: {
	incident: Incident; donnees: Corpus; rapport?: RapportAffichable | null; verification?: readonly ResultatVerification[] | null
}): string {
	const { incident, donnees, rapport, verification } = entree;
	const { resolution: r, impact } = incident;
	const fait = donnees.faits.find((f) => f.id === incident.fait);
	if (!fait) throw new Error(`Fait inconnu : ${incident.fait}`);
	const sections = new Map(donnees.sections.map((s) => [s.id, s]));
	const valeur = (v: string) => md([v, fait.unite].filter(Boolean).join(' '));
	const l: string[] = [
		`# Incident ${md(incident.id)} · ${md(fait.sujet)}`, '',
		`Statut : ${incident.statut} · décision v${incident.version}`, '',
		'## Décision', '',
		`- Valeur décidée : **${valeur(r.valeur)}**, par ${md(r.par)} le ${md(r.decideLe)}`,
		`- Nature : ${r.nature === 'correction' ? 'correction (la valeur décidée a toujours été la bonne)' : 'changement de règle'}`
	];
	if (r.nature === 'changement') {
		l.push(`- Prise d’effet : ${r.effetLe ? md(r.effetLe) : 'date inconnue'}`,
			`- Valeur précédente attestée : ${r.valeurPrecedente ? valeur(r.valeurPrecedente) : 'aucune preuve'}`);
	}
	l.push(`- Exceptions validées : ${r.exceptions.length}`, '', '## Preuves', '');
	for (const e of fait.enonces.filter((x) => x.valeur === r.valeur)) {
		const s = sections.get(e.section);
		l.push(`- Énonce la valeur décidée : ${s ? `${md(s.page)} · ${md(s.titre)} (commit ${md(s.commit)})` : `section inconnue ${md(e.section)}`} — « ${md(e.citation)} »`);
	}
	for (const p of impact.pages) l.push(`- Porte encore ${valeur(p.valeur)} : ${md(p.page)} — « ${md(p.citation)} »`);
	l.push('', '## Impact', '', '| Classement | Reçus |', '| --- | ---: |');
	for (const c of Object.keys(libelleClassement) as Classement[]) l.push(`| ${libelleClassement[c]} | ${impact.compteurs[c]} |`);
	l.push(`| Doublons écartés | ${impact.compteurs.doublons} |`, '', `Destinataires uniques à corriger : **${impact.destinataires.length}**`, '');
	const etats = progression(incident);
	l.push('## Remédiation', '', '| État | Corrections |', '| --- | ---: |');
	for (const e of Object.keys(libelleEtat) as EtatCorrection[]) l.push(`| ${libelleEtat[e]} | ${etats[e]} |`);
	l.push('', '## Vérification', '');
	if (verification?.length) {
		l.push('| Contrôle | Attendu | Obtenu | Résultat |', '| --- | --- | --- | --- |');
		for (const v of verification) l.push(`| ${md(v.nom)} | ${md(v.attendu)} | ${md(v.obtenu)} | ${v.ok ? 'OK' : 'ÉCHEC'} |`);
	} else l.push('Vérification après décision non exécutée.');
	if (rapport) {
		l.push('', '## Analyse rédigée par IA', '', '> Texte proposé par une IA puis validé par le moteur. Les hypothèses restent à vérifier par une personne.', '',
			md(rapport.resume), '', md(rapport.explication), '');
		for (const h of rapport.hypotheses) {
			l.push(`- **Hypothèse** : ${md(h.texte)} (preuves : ${h.preuves.map(md).join(', ') || 'aucune'} ; manque : ${md(h.manquant)} ; à vérifier : ${md(h.verification)})`);
		}
		for (const a of rapport.plan) l.push(`- Action proposée (${md(a.type)}) sur ${md(a.cible)} : ${md(a.raison)}`);
		for (const p of rapport.prevention) l.push(`- Prévention proposée : ${md(p.texte)}`);
	}
	const origines = new Map<string, number>();
	for (const { recu } of impact.recus) origines.set(recu.origine, (origines.get(recu.origine) ?? 0) + 1);
	l.push('', '## Limites', '',
		'- Les classements viennent du moteur déterministe ; aucune IA ne décide d’une valeur.',
		`- Origine des reçus : ${[...origines].map(([o, n]) => `${n} ${o === 'synthetique' ? 'synthétiques' : o === 'session' ? 'de session' : 'importés'}`).join(', ') || 'aucun reçu'}.`,
		`- ${impact.compteurs.incertain + impact.compteurs.invalide} reçus incertains ou invalides attendent une revue humaine.`,
		'- Aucun document n’a été modifié et aucun message n’a été envoyé : les envois sont simulés.', '');
	return l.join('\n');
}
