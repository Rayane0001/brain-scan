import { clePage } from '@brainscan/moteur/moteur.ts';
import {
	analyserImpact, appliquer, contexteCorrection, indexerRecus, instantaneReponses, peutRediger, progression, rendre, secours,
	verifierApresResolution
} from '@brainscan/moteur/rappel/index.ts';
import type {
	ActionRappel, Correction, Incident, PatchDocument, PropositionCorrection, RecuTrace, RegistreRappel, Resolution, ResultatVerification
} from '@brainscan/moteur/rappel/index.ts';
import type { Approbations, DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';
import { redigerPersonne } from '#lib/assistant/rappel.ts';
import { correctionValide, corrigerPassage } from '#lib/assistant/reparation.ts';
import { appliquer as rejouer, effets, type Approbation, type Entree } from './historique.ts';

/** What a decision says beyond its value: Rappel-only, kept on the incident's resolution. */
export type OptionsDecision = Pick<Resolution, 'nature' | 'effetLe' | 'valeurPrecedente' | 'exceptions'>;
/** The decision journal line an incident comes from. The journal stays the one record of decisions. */
type Ligne = { id: string; fait: string; valeur: string; par: string; date: string };
/** What the Rappel slice reads from the session that composes it: the same state, never a copy. */
export type ContexteRappel = {
	donnees: DonneesCerveau;
	/** Active scan corpus id (`nordia` | `gitlab` | `vca`), forwarded as `?corpus=` to Rappel APIs. */
	corpus: string;
	rediger?: (fait: string, section: string, verite: string) => Promise<string>;
	faits(): Fait[];
	recus(): RecuTrace[];
	journal(): Entree[];
	choisi(): Fait | null;
	generation(): number;
	leFait(id: string): Fait;
	section(id: string): Section;
	dire(message: string | null): void;
	journaliserApprobation(incident: Incident, corrections: Correction[]): void;
};

export const registreVide = (): RegistreRappel => ({ incidents: {}, journal: [] });
/** Who the journal writes for a change the AI applied alone, under the visitor's permission. */
export const PAR_IA = 'IA';
/** Why a text is not a model's when nothing went wrong: no model plugged, or a value swapped in place. Not worth a line on screen. */
export const ROUTINE = ['Modèle déterministe de la démonstration.', 'Remplacement mécanique.'];
const A_CONFIRMER = 'Valeur choisie par l’IA : un humain doit la confirmer avant toute correction.';
const couvert = new Set(['juste', 'perime', 'exception', 'deja_corrige']);
const messageErreur = (erreur: unknown) => (erreur instanceof Error ? erreur.message : String(erreur));

function derniersIncidents(registre: RegistreRappel): Map<string, Incident> {
	const derniers = new Map<string, Incident>();
	for (const i of Object.values(registre.incidents)) {
		if (i.version > (derniers.get(i.fait)?.version ?? 0)) derniers.set(i.fait, i);
	}
	return derniers;
}

function recueillirApprobations(incidents: Iterable<Incident>): Approbations {
	const pages = new Set<string>();
	const personnes = new Set<string>();
	for (const i of incidents) {
		const traites = new Set<string>();
		for (const c of Object.values(i.corrections)) {
			if (c.cible.type === 'page' && c.etat === 'approuvee') pages.add(clePage(i.fait, c.cible.section));
			if (c.cible.type === 'personne') {
				if (c.etat === 'envoyee_simulee') {
					for (const id of c.cible.recus) personnes.add(id);
				}
				if (c.etat === 'rejetee' || c.etat === 'envoyee_simulee') traites.add(c.cible.destinataire);
			}
		}
		for (const { recu, classement } of i.impact.recus) {
			if (couvert.has(classement) || (
				(classement === 'incertain' || classement === 'invalide') && traites.has(recu.destinataire)
			)) personnes.add(recu.id);
		}
	}
	return { pages: [...pages], personnes: [...personnes] };
}

/**
 * The Rappel slice of the session: incidents, corrections and their audit. It never decides a value:
 * `cycle` is called by the session's own choice and reopening, so the journal and the registry move together.
 */
export function creerRappel(ctx: ContexteRappel) {
	const { donnees, corpus } = ctx;
	let registre = $state.raw<RegistreRappel>(registreVide());
	let panne = $state<string | null>(null);
	let redactions = $state.raw<ReadonlySet<string>>(new Set());
	let raisons = $state.raw<Record<string, string>>({});
	let verifications = $state.raw<Record<string, ResultatVerification[]>>({});

	// A reopened fact repairs nothing: only the latest incident of a fact still decided with its value counts.
	const incidents = $derived.by(() => {
		const faits = ctx.faits();
		return new Map([...derniersIncidents(registre)].filter(([id, i]) => faits.find((f) => f.id === id)?.verite === i.resolution.valeur));
	});
	const incidentChoisi = $derived.by(() => {
		const fait = ctx.choisi();
		return fait ? incidents.get(fait.id) ?? null : null;
	});
	const approuve = $derived(recueillirApprobations(incidents.values()));
	const revues = $derived.by(() => {
		const recusTraites = new Set(approuve.personnes);
		return [...incidents.values()].filter((i) => i.statut === 'ouvert' && (
			i.impact.recus.some(({ recu, classement }) =>
				(classement === 'incertain' || classement === 'invalide') && !recusTraites.has(recu.id)
			) || Object.values(i.corrections).some((c) => c.etat === 'revue_manuelle')
		)).map((i) => i.fait);
	});

	/**
	 * A value the AI chose alone repairs nothing until a human vouches for it: the AI is never the last word on what gets corrected.
	 * Read from the journal, a return or an undo included.
	 */
	const aConfirmer = (i: Incident | undefined) => {
		if (!i || i.resolution.par !== PAR_IA) return false;
		const solde = ctx.journal().flatMap(effets).reduce((n, e) =>
			e.type === 'confirmation' && e.decision === i.resolution.decision ? n + 1
				: e.type === 'infirmation' && e.decision === i.resolution.decision ? n - 1 : n, 0);
		return solde <= 0;
	};
	/** Approving or sending under an unconfirmed AI choice is refused, with the reason on screen. */
	const libre = (i: Incident | undefined) => {
		if (aConfirmer(i)) ctx.dire(A_CONFIRMER);
		return !aConfirmer(i);
	};

	function agir(action: ActionRappel): boolean {
		const resultat = appliquer(registre, action, new Date().toISOString());
		if ('refus' in resultat) {
			ctx.dire(resultat.refus);
			return false;
		}
		registre = resultat.registre;
		ctx.dire(null);
		return true;
	}

	function approuver(action: Extract<ActionRappel, { type: 'approuver' | 'approuverTout' }>, incident: Incident) {
		if (!libre(incident) || !agir(action)) return;
		const nouvelles = Object.values(registre.incidents[incident.id].corrections).filter(
			(c) => c.etat === 'approuvee' && incident.corrections[c.id].etat !== 'approuvee'
		);
		if (nouvelles.length) ctx.journaliserApprobation(incident, nouvelles);
	}

	const etatPour = (e: Approbation) => e.type === 'approbation' ? 'proposee' : 'approuvee';
	function modifiable(e: Approbation, attendu = etatPour(e)) {
		const i = incidents.get(e.fait);
		return i?.id === e.incident && i.statut === 'ouvert' && !aConfirmer(i) &&
			e.corrections.every((id) => i.corrections[id]?.etat === attendu);
	}

	async function redigerIncident(
		incident: Incident,
		corrections = Object.values(incident.corrections).filter((c) => c.etat === 'a_rediger'),
		horsLigne = false
	) {
		const courante = ctx.generation();
		const encoreActif = () => ctx.generation() === courante && registre.incidents[incident.id]?.statut === 'ouvert';
		const aRediger = corrections.filter((c) =>
			c.cible.type === 'personne' && !redactions.has(c.id) && peutRediger(incident, c));
		if (!aRediger.length) return;
		redactions = new Set([...redactions, ...aRediger.map((c) => c.id)]);
		try {
			const contexte = contexteCorrection(incident.impact, incident.resolution, 'personne', donnees, globalThis.location?.origin);
			const brouillon = horsLigne
				? { proposition: { ...rendre(secours(contexte), contexte), mode: 'secours' as const }, raison: ROUTINE[0] }
				: await redigerPersonne(incident, donnees, corpus);
			if (!encoreActif()) return;
			for (const c of aRediger) {
				if (registre.incidents[incident.id].corrections[c.id] !== c) continue;
				if (agir({ type: 'proposer', id: c.id, proposition: brouillon.proposition })) {
					const nouvellesRaisons = { ...raisons };
					if (brouillon.raison) nouvellesRaisons[c.id] = brouillon.raison;
					else delete nouvellesRaisons[c.id];
					raisons = nouvellesRaisons;
				}
			}
		} catch (erreur) {
			if (encoreActif()) ctx.dire(messageErreur(erreur));
		} finally {
			if (ctx.generation() === courante) {
				const restantes = new Set(redactions);
				for (const c of aRediger) restantes.delete(c.id);
				redactions = restantes;
			}
		}
	}

	function incidentPourRedaction(c: Correction): Incident | undefined {
		const incident = registre.incidents[c.incident];
		return incident?.statut === 'ouvert' && incident.corrections[c.id] === c && peutRediger(incident, c)
			? incident : undefined;
	}
	const versionDe = (c: Correction) => ({ id: c.id, version: c.version, incident: c.incident });

	function pagePour(c: Correction, incident: Incident) {
		const cible = c.cible;
		if (cible.type !== 'page') throw new Error('Une section est requise pour la reformulation.');
		const enonce = ctx.leFait(incident.fait).enonces.find((e) => e.section === cible.section && e.valeur !== incident.resolution.valeur);
		if (!enonce) throw new Error('Passage à corriger introuvable.');
		return { enonce, section: ctx.section(cible.section) };
	}

	function proposerPage(c: Correction, incident: Incident, texte?: string, raison?: string) {
		const passage = pagePour(c, incident);
		const valeur = incident.resolution.valeur;
		let proposition: PropositionCorrection;
		if (texte !== undefined && correctionValide(texte, passage.enonce, valeur, passage.section.texte)) {
			proposition = { objet: passage.section.titre, texte, mode: 'ia' };
		} else {
			const contexte = contexteCorrection(incident.impact, incident.resolution, 'page', donnees);
			const repli = rendre(secours(contexte), contexte);
			const mecanique = corrigerPassage(passage.section, passage.enonce, valeur);
			proposition = {
				...repli, texte: correctionValide(mecanique, passage.enonce, valeur, passage.section.texte) ? mecanique : repli.texte, mode: 'secours'
			};
		}
		if (!correctionValide(proposition.texte, passage.enonce, valeur, passage.section.texte)) {
			if (c.etat !== 'revue_manuelle') agir({ type: 'revue', id: c.id });
			raisons = { ...raisons, [c.id]: 'La proposition doit être corrigée à la main.' };
			return;
		}
		if (agir({ type: 'proposer', id: c.id, proposition })) {
			raisons = { ...raisons, [c.id]: proposition.mode === 'secours' ? raison ?? ROUTINE[1] : '' };
		}
	}

	/** A page fix as the panel and the outbox show it. */
	const vuePage = (incident: Incident, c: Correction) => {
		if (c.cible.type !== 'page' || !c.proposition) return [];
		const passage = pagePour(c, incident);
		const texte = c.proposition.texte;
		return [{
			...passage, fait: ctx.leFait(incident.fait), cle: clePage(incident.fait, passage.section.id), texte, parIA: c.proposition.mode === 'ia',
			valide: correctionValide(texte, passage.enonce, incident.resolution.valeur, passage.section.texte), approuvee: c.etat === 'approuvee'
		}];
	};

	const correctionPage = (faitId: string, sectionId: string) => {
		const incident = incidents.get(faitId);
		const correction = Object.values(incident?.corrections ?? {}).find((c) =>
			c.cible.type === 'page' && c.cible.section === sectionId);
		return incident && correction ? { incident, correction } : null;
	};

	const actions = {
		get registre() { return registre; },
		/** Every incident of the session, every version, oldest first. Read-only. */
		get incidents() { return Object.values(registre.incidents); },
		/** The incidents that count now: one per fact still decided with the value it was opened for. */
		get incidentsActifs() { return [...incidents.values()]; },
		incident(id: string): Incident | null { return Object.hasOwn(registre.incidents, id) ? registre.incidents[id] : null; },
		/** How many corrections of an incident are in each state. */
		progression(id: string) {
			const i = Object.hasOwn(registre.incidents, id) ? registre.incidents[id] : null;
			if (!i) throw new Error(`Incident inconnu : ${id}`);
			return progression(i);
		},
		get panne() { return panne; },
		get raisons() { return raisons; },
		get redactions() { return redactions; },
		get incidentChoisi() { return incidentChoisi; },
		/** Approvals are read from the incidents: there is no second record of them. */
		get approuve() { return approuve; },
		get resultatsVerification() { return incidentChoisi ? verifications[incidentChoisi.id] ?? [] : []; },
		get aReparer() {
			return {
				pages: incidentChoisi?.impact.pages ?? [],
				personnes: incidentChoisi?.impact.recus.filter((r) => r.classement === 'errone').map((r) => r.recu) ?? []
			};
		},
		get corrections() {
			const incident = incidentChoisi;
			return incident ? Object.values(incident.corrections).flatMap((c) => vuePage(incident, c)) : [];
		},
		/** Every approved page fix, across all facts: what the owners of the pages must carry over. Brain Scan never edits a document. */
		get reports() {
			return [...incidents.values()].flatMap((i) => Object.values(i.corrections).flatMap((c) => vuePage(i, c)).filter((c) => c.approuvee));
		},
		get envois() {
			return [...incidents.values()].flatMap((i) => Object.values(i.corrections).flatMap((c) => {
				if (c.etat !== 'envoyee_simulee' || c.cible.type !== 'personne' || !c.proposition) return [];
				const [id] = c.cible.recus;
				const recu = ctx.recus().find((r) => r.id === id);
				return recu ? [{ recu, texte: c.proposition.texte }] : [];
			}));
		},
		/** The decision the AI applied alone, still waiting for a human, on this fact: its journal id, or null. */
		aConfirmer(faitId: string) {
			const i = incidents.get(faitId);
			return i && aConfirmer(i) ? i.resolution.decision ?? null : null;
		},
		approuver(c: Correction) {
			const i = incidents.get(registre.incidents[c.incident]?.fait);
			if (i?.corrections[c.id] === c) approuver({ type: 'approuver', ...versionDe(c) }, i);
		},
		approuverPage(faitId: string, sectionId: string) {
			const page = correctionPage(faitId, sectionId);
			if (page) approuver({ type: 'approuver', ...versionDe(page.correction) }, page.incident);
		},
		/** Approve a page fix with the passage a model proposed: the record keeps the text the human saw, once the passage check accepts it. */
		approuverCorrectif(c: Correction, patch: PatchDocument, mode: PropositionCorrection['mode']) {
			const i = incidents.get(registre.incidents[c.incident]?.fait);
			if (!i || i.corrections[c.id] !== c || c.cible.type !== 'page' || !libre(i)) return;
			if (mode !== 'secours') {
				const { enonce, section } = pagePour(c, i);
				const texte = section.texte.replace(patch.original, patch.propose);
				if (!correctionValide(texte, enonce, i.resolution.valeur, section.texte)) {
					ctx.dire('La proposition du modèle ne passe pas le contrôle du passage : rien n’est approuvé.');
					return;
				}
				if (texte !== c.proposition?.texte) {
					if (!agir({ type: 'revue', id: c.id }) || !agir({ type: 'proposer', id: c.id, proposition: { objet: section.titre, texte, mode } })) return;
					raisons = { ...raisons, [c.id]: '' };
				}
			}
			const courant = registre.incidents[i.id];
			approuver({ type: 'approuver', ...versionDe(courant.corrections[c.id]) }, courant);
		},
		toutApprouver(faitId: string) {
			const i = incidents.get(faitId);
			if (i) approuver({ type: 'approuverTout', incident: i.id, version: i.version }, i);
		},
		prevenir(recuId: string) {
			const recu = ctx.recus().find((r) => r.id === recuId);
			const i = recu && incidents.get(recu.fait);
			const c = i && Object.values(i.corrections).find((c) => c.cible.type === 'personne' && c.cible.recus.includes(recuId));
			if (c && libre(i)) agir({ type: 'envoyer', id: c.id });
		},
		rejeter(id: string, motif: string) { agir({ type: 'rejeter', id, motif }); },
		revue(id: string) { agir({ type: 'revue', id }); },
		peutRediger(c: Correction) { return !!incidentPourRedaction(c); },
		reprendreRedaction(c: Correction) {
			const i = incidentPourRedaction(c);
			if (!i) return;
			if (c.cible.type === 'page') proposerPage(c, i);
			else void redigerIncident(i, [c]);
		},
		envoyerTout(faitId: string) {
			const i = incidents.get(faitId);
			if (!libre(i)) return;
			for (const c of Object.values(i ? registre.incidents[i.id].corrections : {})) {
				if (c.cible.type === 'personne' && c.etat === 'approuvee' && !agir({ type: 'envoyer', id: c.id })) break;
			}
		},
		/** Ask a model to reword a page. Its text replaces the mechanical fix only if the passage check accepts it. */
		async reformuler(faitId: string, sectionId: string) {
			const page = correctionPage(faitId, sectionId);
			if (!ctx.rediger || !page) {
				panne = 'Reformulation impossible : pas de modèle, ou fait non tranché.';
				return;
			}
			const { incident, correction } = page;
			if (redactions.has(correction.id)) return;
			if (correction.etat === 'proposee' && !agir({ type: 'revue', id: correction.id })) return;
			const cible = registre.incidents[incident.id].corrections[correction.id];
			if (!incidentPourRedaction(cible)) return;
			const courante = ctx.generation();
			const encoreActive = () => courante === ctx.generation() && !!incidentPourRedaction(cible);
			redactions = new Set([...redactions, cible.id]);
			panne = null;
			try {
				const texte = await ctx.rediger(faitId, sectionId, incident.resolution.valeur);
				if (encoreActive()) proposerPage(cible, incident, texte, 'Reformulation rejetée par le contrôle du passage.');
			} catch (e) {
				if (encoreActive()) {
					panne = messageErreur(e);
					proposerPage(cible, incident, undefined, panne);
				}
			} finally {
				if (courante === ctx.generation()) redactions = new Set([...redactions].filter((id) => id !== cible.id));
			}
		},
		clore(incident: string) { agir({ type: 'clore', incident }); },
		verifier() {
			if (!incidentChoisi) return;
			const { id, resolution } = incidentChoisi;
			const journal = ctx.journal();
			const rang = journal.findIndex((e) => e.id === resolution.decision);
			if (rang < 0) {
				ctx.dire('La décision de ce rappel n’est plus dans l’historique : vérification impossible.');
				return;
			}
			// The answers before the decision are replayed from the journal, the one record of every change: a reload keeps them.
			const depart = { faits: donnees.faits, noeuds: donnees.noeuds, liens: donnees.liens };
			const avant = new Map(instantaneReponses(journal.slice(0, rang).reduce((g, e) => rejouer(g, e, ctx.recus()), depart).faits, donnees.sections));
			// A fact a human decided or reopened since then answers differently on purpose: it is compared with itself.
			const maintenant = instantaneReponses(ctx.faits(), donnees.sections);
			for (const e of journal.slice(rang).flatMap(effets)) {
				const reponse = 'fait' in e && maintenant.get(e.fait);
				if (reponse) avant.set(e.fait, reponse);
			}
			ctx.dire(null);
			verifications = { ...verifications, [id]: verifierApresResolution(donnees, ctx.faits(), resolution, avant) };
		}
	};

	/** Called only by the session's decision lifecycle, never by the panel. */
	const cycle = {
		modifiable,
		rejouerApprobation(e: Approbation) {
			if (!modifiable(e)) return false;
			const i = registre.incidents[e.incident];
			for (const id of e.corrections) {
				if (!agir({ type: e.type === 'approbation' ? 'approuver' : 'desapprouver', id, version: i.version })) return false;
			}
			return true;
		},
		/** A prior draft can carry over only on an explicit undo and an identical target. */
		reporterApprobations(fait: string, ancienId: string) {
			const ancien = registre.incidents[ancienId];
			const nouveau = incidents.get(fait);
			if (!ancien || !nouveau || ancien.fait !== fait || !libre(nouveau)) return;
			const { valeur, nature, effetLe, valeurPrecedente, exceptions } = ancien.resolution;
			const resolution = nouveau.resolution;
			if (valeur !== resolution.valeur || nature !== resolution.nature || effetLe !== resolution.effetLe ||
				valeurPrecedente !== resolution.valeurPrecedente || JSON.stringify(exceptions) !== JSON.stringify(resolution.exceptions)) return;
			for (const c of Object.values(nouveau.corrections)) {
				const precedente = Object.values(ancien.corrections).find((p) => JSON.stringify(p.cible) === JSON.stringify(c.cible));
				const dernier = precedente?.journal.at(-1)?.type;
				const avant = dernier === 'rouvrir' ? precedente?.journal.at(-2)?.type : dernier;
				if (!precedente?.proposition || (avant !== 'approuver' && avant !== 'approuverTout')) continue;
				if (agir({ type: 'proposer', id: c.id, proposition: precedente.proposition })) {
					agir({ type: 'approuver', ...versionDe(c) });
				}
			}
		},

		/** Open the incident of a decision about to be recorded. False, with the reason on screen, when Rappel refuses it: then nothing is recorded. */
		ouvrir(ligne: Ligne, options?: OptionsDecision): boolean {
			try {
				const nature = options?.nature ?? 'correction';
				const effetLe = nature === 'changement' ? options?.effetLe ?? null : null;
				if (nature === 'changement' && !effetLe) throw new Error('Choisissez la date d’entrée en vigueur.');
				const faits = ctx.faits();
				const precedent = derniersIncidents(registre).get(ligne.fait);
				const resolution: Resolution = {
					fait: ligne.fait, valeur: ligne.valeur, par: ligne.par, decideLe: ligne.date, decision: ligne.id, nature, effetLe,
					valeurPrecedente: nature === 'changement' ? options?.valeurPrecedente ?? null : null,
					exceptions: options?.exceptions ?? [], version: (precedent?.version ?? 0) + 1
				};
				const dejaCorriges = new Set<string>();
				for (const i of Object.values(registre.incidents)) {
					if (i.fait !== ligne.fait || i.resolution.valeur !== ligne.valeur) continue;
					for (const c of Object.values(i.corrections)) {
						if (c.etat === 'envoyee_simulee' && c.cible.type === 'personne') {
							for (const id of c.cible.recus) dejaCorriges.add(id);
						}
					}
				}
				const impact = analyserImpact({ faits, sections: donnees.sections }, resolution, indexerRecus(ctx.recus()), dejaCorriges);
				return agir({ type: 'ouvrir', resolution, impact });
			} catch (erreur) {
				ctx.dire(messageErreur(erreur));
				return false;
			}
		},
		/** Once the decided fact is in place: draft the page fixes, then ask for the notes to people. */
		preparer(faitId: string, horsLigne = false) {
			const incident = incidents.get(faitId);
			if (!incident) throw new Error(`Fait ${faitId} : aucun incident ouvert`);
			for (const c of Object.values(incident.corrections)) {
				if (c.cible.type === 'page' && c.etat === 'a_rediger') proposerPage(c, incident);
			}
			return redigerIncident(incident, undefined, horsLigne);
		},
		/** The decision behind the open incident was taken back: whatever it had not delivered yet is obsolete. */
		rouvrir(faitId: string, decision: string) {
			const ouvert = derniersIncidents(registre).get(faitId);
			if (ouvert?.statut === 'ouvert' && !agir({ type: 'rouvrir', incident: ouvert.id, decision })) {
				throw new Error(`Fait ${faitId} : l’incident ${ouvert.id} n’a pas pu être rouvert`);
			}
		},
		/** What the last decision with this value said beyond it, to choose it again the same way. */
		optionsDe(faitId: string, valeur: string): OptionsDecision | undefined {
			return Object.values(registre.incidents).findLast((i) => i.fait === faitId && i.resolution.valeur === valeur)?.resolution;
		},
		/** Back to a saved registry. Drafts still on their way belonged to the state left behind. */
		restaurer(r: RegistreRappel) {
			registre = r;
			redactions = new Set();
			raisons = {};
			verifications = {};
			panne = null;
		}
	};

	return { actions, cycle, revues: () => revues };
}
