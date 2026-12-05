import { verifier } from '../moteur.ts';
import type { DonneesCerveau, Recu, Section } from '../types.ts';
import type { EntreeRecu, IndexRecus, Origine, RecuTrace } from './types.ts';

const origines = new Set<unknown>(['session', 'synthetique', 'importe']);
export const LIMITES_RECU = Object.freeze({
	id: 512, question: 4096, fait: 256, valeur_donnee: 1024, section: 256, destinataire: 256,
	date: 29, via: 256, origine: 11, commit: 256
} satisfies Record<keyof RecuTrace, number>);
const limites = Object.entries(LIMITES_RECU);
const clesInterdites = ['__proto__', 'constructor', 'prototype'];
type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;

export function jourISO(date: unknown): string | null {
	if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.test(date)) return null;
	const jour = date.slice(0, 10);
	const ms = Date.parse(jour);
	return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === jour ? jour : null;
}

function erreurForme(r: unknown): string | null {
	if (!r || typeof r !== 'object' || Array.isArray(r)) return 'Reçu mal formé.';
	for (const cle of clesInterdites) {
		if (Object.hasOwn(r, cle)) return `Clé interdite dans le reçu : ${cle}.`;
	}
	const obj = r as Record<string, unknown>;
	for (const [champ, limite] of limites) {
		const valeur = Object.hasOwn(obj, champ) ? obj[champ] : undefined;
		if (typeof valeur === 'string' && valeur.length > limite) {
			return `Le champ ${champ} dépasse la limite de ${limite} caractères.`;
		}
		if (champ === 'date' || (champ === 'commit' && valeur === null)) continue;
		if (typeof valeur !== 'string' || !valeur.trim()) return 'Reçu mal formé.';
	}
	return origines.has(obj.origine) ? null : 'Origine du reçu invalide.';
}

export function lireRecu(r: unknown): RecuTrace | null {
	return erreurForme(r) ? null : r as RecuTrace;
}

export function validerRecu(r: unknown, donnees: Corpus): { ok: true; recu: RecuTrace } | { ok: false; raison: string } {
	const raison = erreurForme(r);
	if (raison) return { ok: false, raison };
	const recu = r as RecuTrace;
	if (!donnees.faits.some((f) => f.id === recu.fait)) return { ok: false, raison: 'Fait inconnu.' };
	if (!donnees.sections.some((s) => s.id === recu.section)) return { ok: false, raison: 'Section inconnue.' };
	if (!Object.hasOwn(recu, 'date') || !jourISO(recu.date)) return { ok: false, raison: 'Date invalide.' };
	return { ok: true, recu };
}

export function creerRecu(entree: EntreeRecu, existants: readonly RecuTrace[], sections: Section[]): RecuTrace | null {
	const { fait, reponse, question, destinataire, via, date, origine } = entree;
	if ('refus' in reponse) return null;
	const section = reponse.source;
	if (!sections.some((s) => s.id === section.id) ||
		!fait.enonces.some((e) => e.section === section.id && e.valeur === reponse.valeur && verifier(e, section))) {
		throw new Error('La source du reçu ne justifie pas la réponse.');
	}
	const ids = new Set(existants.map((r) => r.id));
	const prefixe = `R-${fait.id}-`;
	let n = 1;
	while (ids.has(`${prefixe}${n}`)) n++;
	const resultat = validerRecu({
		id: `${prefixe}${n}`, question, fait: fait.id, valeur_donnee: reponse.valeur,
		section: section.id, destinataire, date, via, origine, commit: section.commit
	}, { faits: [fait], sections: [section] });
	if (!resultat.ok) throw new Error(resultat.raison);
	return Object.freeze(resultat.recu);
}

export function versTrace(recu: Recu | RecuTrace, origineParDefaut: Origine): RecuTrace {
	return Object.freeze({
		...recu,
		origine: 'origine' in recu ? recu.origine : origineParDefaut,
		commit: 'commit' in recu ? recu.commit : null
	});
}

export function indexerRecus(recus: readonly RecuTrace[]): IndexRecus {
	const parFait = new Map<string, RecuTrace[]>();
	const doublonsParFait = new Map<string, number>();
	const ids = new Set<string>();
	const contenus = new Set<string>();
	let doublons = 0;
	for (const recu of recus) {
		const contenu = JSON.stringify([recu.question, recu.fait, recu.valeur_donnee, recu.section,
			recu.destinataire, recu.date, recu.via, recu.origine, recu.commit]);
		const doublon = ids.has(recu.id) || contenus.has(contenu);
		ids.add(recu.id);
		if (doublon) {
			doublons++;
			doublonsParFait.set(recu.fait, (doublonsParFait.get(recu.fait) ?? 0) + 1);
			continue;
		}
		contenus.add(contenu);
		const groupe = parFait.get(recu.fait);
		if (groupe) groupe.push(recu);
		else parFait.set(recu.fait, [recu]);
	}
	return { parFait, doublonsParFait, doublons };
}
