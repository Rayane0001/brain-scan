import { verifier } from '@brainscan/moteur/moteur.ts';
import type { ExceptionValidee, NatureResolution, Resolution } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';

// Builds contract objects (Fait, Section, Resolution) from the Lab form. No classification logic lives here.

export type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;
export type SourceForm = { page: string; titre: string; citation: string; valeur: 'originale' | 'corrigee' };
export type FormScenario = {
	sujet: string;
	unite: string;
	originale: string;
	corrigee: string;
	sources: SourceForm[];
	nature: NatureResolution;
	decideLe: string;
	effetLe: string;
	preuvePrecedente: boolean;
	effetManquant: boolean;
	sectionInconnue: boolean;
	exceptions: ExceptionValidee[];
};
export type Scenario = { donnees: Corpus; resolution: Resolution };
export const FAIT_LAB = 'F-lab';

export function formDepuisFait(donnees: Corpus, id: string): FormScenario {
	const fait = donnees.faits.find((f) => f.id === id);
	if (!fait) throw new Error(`Fait inconnu : ${id}`);
	const valeurs = [...new Set(fait.enonces.map((e) => e.valeur))];
	const corrigee = fait.verite ?? valeurs[0];
	const originale = valeurs.find((v) => v !== corrigee) ?? corrigee;
	return {
		sujet: fait.sujet, unite: fait.unite, originale, corrigee,
		sources: fait.enonces.map((e) => {
			const s = donnees.sections.find((x) => x.id === e.section);
			return { page: s?.page ?? e.section, titre: s?.titre ?? '', citation: e.citation, valeur: e.valeur === corrigee ? 'corrigee' : 'originale' };
		}),
		nature: 'changement', decideLe: '2026-12-05', effetLe: '2026-09-01', preuvePrecedente: true,
		effetManquant: false, sectionInconnue: false, exceptions: []
	};
}

export function construireScenario(f: FormScenario): { ok: true; scenario: Scenario } | { ok: false; erreurs: string[] } {
	const erreurs: string[] = [];
	if (!f.sujet.trim()) erreurs.push('Le sujet est vide.');
	if (!f.originale.trim() || !f.corrigee.trim()) erreurs.push('Les deux valeurs sont requises.');
	if (f.originale === f.corrigee) erreurs.push('La valeur corrigée doit différer de l’originale.');
	if (f.nature === 'changement' && !f.effetManquant && !f.effetLe) erreurs.push('Un changement exige une date d’effet (ou cochez « date d’effet manquante »).');
	const sections: Section[] = f.sources.map((s, i) => ({
		id: `S-lab-${i + 1}`, page: s.page.trim() || `Page ${i + 1}`, titre: s.titre, url: '', commit: 'lab', texte: `${s.titre}\n${s.citation}`
	}));
	const enonces = f.sources.map((s, i) => ({ section: sections[i].id, valeur: s.valeur === 'corrigee' ? f.corrigee : f.originale, citation: s.citation }));
	enonces.forEach((e, i) => {
		if (!verifier(e, sections[i])) erreurs.push(`Source ${i + 1} : la citation doit contenir la valeur « ${e.valeur} ».`);
	});
	if (!enonces.some((e) => e.valeur === f.corrigee)) erreurs.push('Aucune source n’énonce la valeur corrigée.');
	if (f.sectionInconnue) enonces.push({ section: 'S-lab-absente', valeur: f.originale, citation: `${f.originale} ${f.unite}` });
	for (const [i, e] of f.exceptions.entries()) {
		if (!e.destinataire.trim() || !e.valeur.trim()) erreurs.push(`Exception ${i + 1} : destinataire et valeur requis.`);
	}
	if (erreurs.length) return { ok: false, erreurs };
	const fait: Fait = { id: FAIT_LAB, sujet: f.sujet, unite: f.unite, enonces, verite: null, tranche_par: null };
	const resolution: Resolution = {
		fait: FAIT_LAB, valeur: f.corrigee, par: 'lab', decideLe: f.decideLe, nature: f.nature,
		effetLe: f.nature === 'changement' && !f.effetManquant ? f.effetLe : null,
		valeurPrecedente: f.nature === 'changement' && f.preuvePrecedente ? f.originale : null,
		exceptions: f.exceptions.map((e) => ({ ...e })), version: 1
	};
	return { ok: true, scenario: { donnees: { faits: [fait], sections }, resolution } };
}
