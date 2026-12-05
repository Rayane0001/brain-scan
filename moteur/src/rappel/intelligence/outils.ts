import { trancher } from '@brainscan/moteur/moteur.ts';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import { analyserImpact } from '../impact.ts';
import { indexerRecus } from '../provenance.ts';
import type { Correction, EtatCorrection, Incident, NatureResolution, Resolution, RecuTrace } from '../types.ts';
import { instantaneReponses, verifierApresResolution } from '../verification.ts';
import { contexteRapport } from './preuves.ts';
import { rapportDeterministe, validerRapport, type ActionPlan } from './rapport.ts';

// Read-only tools for the Rappel copilot. They read a bounded snapshot the client sends, recompute everything
// with the engine, and return plain data. None of them decides a value, approves, sends, closes or writes.

/** Recipient tokens exposed to the model: `D1`, `D2`, … — never a real name. */
export const PSEUDONYME_DESTINATAIRE = /^D[1-9]\d*$/;
export const estPseudonymeDestinataire = (s: string) => PSEUDONYME_DESTINATAIRE.test(s);

/** A receipt as the copilot may see it: no question text, recipient already a pseudonym. */
export type RecuAgent = Omit<RecuTrace, 'question'>;
export type CorrectionAgent = { etat: EtatCorrection; cible: 'page' | 'personne'; section?: string; destinataire?: string };
export type ExceptionAgent = { destinataire: string; valeur: string };
/** Minimised resolution: no decider, no journal id, no exception motives. */
export type ResolutionAgent = {
	fait: string;
	valeur: string;
	decideLe: string;
	nature: NatureResolution;
	effetLe: string | null;
	valeurPrecedente: string | null;
	exceptions: ExceptionAgent[];
	version: number;
};
export type IncidentAgent = {
	id: string;
	fait: string;
	version: number;
	statut: 'ouvert' | 'clos';
	resolution: ResolutionAgent;
	corrections: CorrectionAgent[];
};
export type EtatRappelAgent = { incidents: IncidentAgent[]; recus: RecuAgent[] };
type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'> & Partial<Pick<DonneesCerveau, 'liens' | 'noeuds'>>;

/** Stable D1…Dn table: existing pseudonyms kept; raw strings get the next free index. Safe to re-run (no double-map). */
function tablePseudonymes() {
	const vus = new Map<string, string>();
	let max = 0;
	const retenir = (pseudo: string) => {
		vus.set(pseudo, pseudo);
		max = Math.max(max, Number(pseudo.slice(1)));
	};
	return {
		alias(brut: string): string {
			const cle = brut.trim();
			if (!cle) throw new Error('Destinataire vide.');
			const deja = vus.get(cle);
			if (deja) return deja;
			if (estPseudonymeDestinataire(cle)) {
				retenir(cle);
				return cle;
			}
			const id = `D${max + 1}`;
			max += 1;
			vus.set(cle, id);
			return id;
		}
	};
}

/**
 * Re-apply recipient pseudonyms on an agent snapshot (identity if already `Dn`).
 * Strips leftover free text (`motif`, `decision`, `par`, `question`) if a caller left them.
 */
export function normaliserEtatRappelAgent(etat: EtatRappelAgent): EtatRappelAgent {
	const { alias } = tablePseudonymes();
	return {
		incidents: etat.incidents.map((i) => ({
			id: i.id,
			fait: i.fait,
			version: i.version,
			statut: i.statut,
			resolution: {
				fait: i.resolution.fait,
				valeur: i.resolution.valeur,
				decideLe: i.resolution.decideLe,
				nature: i.resolution.nature,
				effetLe: i.resolution.effetLe,
				valeurPrecedente: i.resolution.valeurPrecedente,
				version: i.resolution.version,
				exceptions: i.resolution.exceptions.map((e) => ({ destinataire: alias(e.destinataire), valeur: e.valeur }))
			},
			corrections: i.corrections.map((c) =>
				c.cible === 'page'
					? { etat: c.etat, cible: 'page' as const, section: c.section }
					: { etat: c.etat, cible: 'personne' as const, destinataire: alias(c.destinataire ?? '') }
			)
		})),
		recus: etat.recus.map((r) => ({ ...r, destinataire: alias(r.destinataire) }))
	};
}

/**
 * The exact payload the browser should send as `rappel` on `/api/assistant/agent`.
 * De-identifies every recipient (receipts, personne corrections, exceptions), drops question / decider /
 * exception motives / decision ids / correction drafts. Call this once — do not pre-map recipients.
 */
export function resumePourAgent(incidents: Iterable<Incident>, recus: readonly RecuTrace[]): EtatRappelAgent {
	const brut: EtatRappelAgent = {
		incidents: [...incidents].map((i) => ({
			id: i.id,
			fait: i.fait,
			version: i.version,
			statut: i.statut,
			resolution: {
				fait: i.resolution.fait,
				valeur: i.resolution.valeur,
				decideLe: i.resolution.decideLe,
				nature: i.resolution.nature,
				effetLe: i.resolution.effetLe,
				valeurPrecedente: i.resolution.valeurPrecedente,
				version: i.resolution.version,
				exceptions: i.resolution.exceptions.map((e) => ({ destinataire: e.destinataire, valeur: e.valeur }))
			},
			corrections: Object.values(i.corrections).map((c): CorrectionAgent =>
				c.cible.type === 'page'
					? { etat: c.etat, cible: 'page', section: c.cible.section }
					: { etat: c.etat, cible: 'personne', destinataire: c.cible.destinataire }
			)
		})),
		recus: recus.map(({ question: _q, ...r }) => r)
	};
	return normaliserEtatRappelAgent(brut);
}

function trouver(rappel: EtatRappelAgent, id: string): IncidentAgent {
	const incident = rappel.incidents.find((i) => i.id === id);
	if (!incident) throw new Error(`Incident inconnu : ${id.slice(0, 80)}. Utilise lister_incidents.`);
	return incident;
}

/** The engine's view of a snapshot incident: impact recomputed from the receipts, corrections as sent. */
function reconstruire(donnees: Corpus, rappel: EtatRappelAgent, id: string): Incident {
	const entree = trouver(rappel, id);
	if (!donnees.faits.some((f) => f.id === entree.fait)) throw new Error(`Fait inconnu dans ce cerveau : ${entree.fait.slice(0, 80)}`);
	const resolution: Resolution = {
		...entree.resolution,
		par: 'humain',
		exceptions: entree.resolution.exceptions.map((e) => ({ ...e, motif: '' }))
	};
	// Internal redaction marker, not evidence: the engine requires a non-empty question and deduplicates content with it.
	// Key it by receipt ID so distinct redacted receipts do not collapse when their original questions are unavailable.
	const recus = rappel.recus.filter((r) => r.fait === entree.fait).map((r): RecuTrace => ({
		...r,
		question: `[omise:${r.id}]`
	}));
	const impact = analyserImpact(donnees, resolution, indexerRecus(recus), new Set());
	const corrections: Record<string, Correction> = {};
	entree.corrections.forEach((c, i) => {
		const cle = `${entree.id}:C${i + 1}`;
		corrections[cle] = {
			id: cle,
			incident: entree.id,
			version: entree.version,
			etat: c.etat,
			proposition: null,
			journal: [],
			cible: c.cible === 'page' ? { type: 'page', section: c.section ?? '' } : { type: 'personne', destinataire: c.destinataire ?? '', recus: [] }
		};
	});
	return { id: entree.id, fait: entree.fait, version: entree.version, statut: entree.statut, resolution, impact, corrections };
}

export function listerIncidents(donnees: Corpus, rappel: EtatRappelAgent) {
	return rappel.incidents.map((i) => ({
		id: i.id,
		fait: i.fait,
		sujet: donnees.faits.find((f) => f.id === i.fait)?.sujet ?? null,
		version: i.version,
		statut: i.statut,
		valeurDecidee: i.resolution.valeur,
		nature: i.resolution.nature
	}));
}

export function resumerIncident(donnees: Corpus, rappel: EtatRappelAgent, id: string) {
	const ctx = contexteRapport(reconstruire(donnees, rappel, id), donnees);
	const { resume, explication } = rapportDeterministe(ctx);
	return {
		incident: id,
		statut: trouver(rappel, id).statut,
		decision: ctx.decision,
		sources: ctx.sources,
		remediation: ctx.remediation,
		resume,
		explication,
		refs: ctx.refs
	};
}

export function resumerImpact(donnees: Corpus, rappel: EtatRappelAgent, id: string) {
	const ctx = contexteRapport(reconstruire(donnees, rappel, id), donnees);
	return { incident: id, compteurs: ctx.compteurs, totaux: ctx.totaux, groupes: ctx.groupes, assistants: ctx.assistants, recusARevoir: ctx.recus };
}

/** The engine's own classification and its justification; the model may only rephrase it. */
export function expliquerRecu(donnees: Corpus, rappel: EtatRappelAgent, id: string, recu: string) {
	const classe = reconstruire(donnees, rappel, id).impact.recus.find((r) => r.recu.id === recu);
	if (!classe) throw new Error(`Reçu inconnu pour cet incident : ${recu.slice(0, 80)}`);
	const { recu: r, classement, preuve } = classe;
	return { recu: r.id, classement, preuve, valeurDonnee: r.valeur_donnee, date: r.date, via: r.via, destinataire: r.destinataire };
}

/** A plan checked by the same validator as AI reports. Display only: nothing is executed. */
export function proposerRemediation(donnees: Corpus, rappel: EtatRappelAgent, id: string, plan?: ActionPlan[]) {
	const ctx = contexteRapport(reconstruire(donnees, rappel, id), donnees);
	const base = rapportDeterministe(ctx);
	if (plan === undefined) return { ok: true as const, plan: base.plan, origine: 'deterministe' as const };
	const v = validerRapport({ ...base, plan }, ctx);
	return v.ok ? { ok: true as const, plan: v.rapport.plan, origine: 'propose' as const } : { ok: false as const, raisons: v.raisons };
}

/** Runs the real answer path as if the decision were applied, on a copy: the snapshot is left untouched. */
export function verifierResolution(donnees: Corpus, rappel: EtatRappelAgent, id: string) {
	const incident = reconstruire(donnees, rappel, id);
	const indecis = donnees.faits.map((f) => (f.id === incident.fait ? { ...f, verite: null, tranche_par: null } : f));
	const avant = instantaneReponses(indecis, donnees.sections);
	const apres = indecis.map((f) => (f.id === incident.fait ? trancher(f, incident.resolution.valeur, 'humain', []).fait : f));
	return verifierApresResolution({ faits: indecis, sections: donnees.sections }, apres, incident.resolution, avant);
}
