import { clePage } from '@brainscan/moteur/moteur.ts';
import {
	analyserImpact, appliquer, contexteCorrection, indexerRecus, instantaneReponses, peutRediger, progression, rendre, secours,
	verifierApresResolution
} from '@brainscan/moteur/rappel/index.ts';
import type {
	ActionRappel, Correction, Incident, InstantaneReponses, PropositionCorrection, RecuTrace, RegistreRappel, Resolution,
	ResultatVerification
} from '@brainscan/moteur/rappel/index.ts';
import type { Approbations, DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';
import { redigerPersonne } from '#lib/assistant/rappel.ts';
import { correctionValide, corrigerPassage } from '#lib/assistant/reparation.ts';
import { effets, type Approbation, type Entree } from './historique.ts';

/** What a decision says beyond its value: Rappel-only, kept on the incident's resolution. */
export type OptionsDecision = Pick<Resolution, 'nature' | 'effetLe' | 'valeurPrecedente' | 'exceptions'>;
/** The decision journal line an incident comes from. The journal stays the one record of decisions. */
type Ligne = { id: string; fait: string; valeur: string; par: string; date: string };
/** What the Rappel slice reads from the session that composes it: the same state, never a copy. */
export type ContexteRappel = {
	donnees: DonneesCerveau;
	rediger?: (fait: string, section: string, verite: string) => Promise<string>;
	faits(): Fait[];
	recus(): RecuTrace[];
	journal(): Entree[];
	choisi(): Fait | null;
	generation(): number;
	leFait(id: string): Fait;
	section(id: string): Section;
	dire(message: string | null): void;
	approbation?(fait: string, pages: string[], personnes: string[], corrections: string[]): void;
};

export const registreVide = (): RegistreRappel => ({ incidents: {}, journal: [] });
/** Who the journal writes for a change the AI applied alone, under the visitor's permission. */
export const PAR_IA = 'IA';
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

function memeCible(a: Correction, b: Correction) {
	if (a.cible.type === 'page') return b.cible.type === 'page' && a.cible.section === b.cible.section;
	return b.cible.type === 'personne' && a.cible.destinataire === b.cible.destinataire && b.cible.recus.every((id) => a.cible.type === 'personne' && a.cible.recus.includes(id));
}

function precedentEtatApprouve(c: Correction) {
	const dernier = c.journal.findLast((e) => e.type !== 'rouvrir' && e.type !== 'obsolete');
	return dernier?.type === 'approuver' || dernier?.type === 'approuverTout';
}

function recueillirApprobations(incidents: Iterable<Incident>, avecCouverture: boolean): Approbations {
	const pages = new Set<string>();
	const personnes = new Set<string>();
	for (const i of incidents) {
		const traites = new Set<string>();
		for (const c of Object.values(i.corrections)) {
			if (c.cible.type === 'page' && c.etat === 'approuvee') pages.add(clePage(i.fait, c.cible.section));
			if (c.cible.type === 'personne') {
				if (c.etat === 'envoyee_simulee' || (!avecCouverture && c.etat === 'approuvee')) {
					for (const id of c.cible.recus) personnes.add(id);
				}
				if (c.etat === 'rejetee' || c.etat === 'envoyee_simulee') traites.add(c.cible.destinataire);
			}
		}
		if (!avecCouverture) continue;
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
	const { donnees } = ctx;
	let registre = $state.raw<RegistreRappel>(registreVide());
	let panne = $state<string | null>(null);
	let redactions = $state.raw<ReadonlySet<string>>(new Set());
	let raisons = $state.raw<Record<string, string>>({});
	let verifications = $state.raw<Record<string, ResultatVerification[]>>({});
	// Keyed by the resolution object: a registry read back from a save has no snapshot, and the check says so.
	const avants = new WeakMap<Resolution, InstantaneReponses>();

	// A reopened fact repairs nothing: only the latest incident of a fact still decided with its value counts.
	const incidents = $derived.by(() => {
		const faits = ctx.faits();
		return new Map([...derniersIncidents(registre)].filter(([id, i]) => faits.find((f) => f.id === id)?.verite === i.resolution.valeur));
	});
	const incidentChoisi = $derived.by(() => {
		const fait = ctx.choisi();
		return fait ? incidents.get(fait.id) ?? null : null;
	});
	const approuve = $derived(recueillirApprobations(incidents.values(), false));
	const couverture = $derived(recueillirApprobations(incidents.values(), true));
	const revues = $derived.by(() => {
		const recusTraites = new Set(couverture.personnes);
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

	function agir(action: ActionRappel, inscrire = true): boolean {
		const avant = registre;
		const resultat = appliquer(registre, action, new Date().toISOString());
		if ('refus' in resultat) {
			ctx.dire(resultat.refus);
			return false;
		}
		registre = resultat.registre;
		if (inscrire && (action.type === 'approuver' || action.type === 'approuverTout')) {
			for (const i of Object.values(registre.incidents)) {
				if (i === avant.incidents[i.id]) continue;
				const changements = Object.values(i.corrections).filter((c) =>
					c.etat === 'approuvee' && avant.incidents[i.id]?.corrections[c.id]?.etat !== 'approuvee');
				if (changements.length) ctx.approbation?.(i.fait,
					changements.flatMap((c) => c.cible.type === 'page' ? [clePage(i.fait, c.cible.section)] : []),
					changements.flatMap((c) => c.cible.type === 'personne' ? c.cible.recus : []),
					changements.map((c) => c.id));
			}
		}
		ctx.dire(null);
		return true;
	}

	async function redigerIncident(
		incident: Incident,
		corrections = Object.values(incident.corrections).filter((c) => c.etat === 'a_rediger')
	) {
		const courante = ctx.generation();
		const encoreActif = () => ctx.generation() === courante && registre.incidents[incident.id]?.statut === 'ouvert';
		const aRediger = corrections.filter((c) =>
			c.cible.type === 'personne' && !redactions.has(c.id) && peutRediger(incident, c));
		if (!aRediger.length) return;
		redactions = new Set([...redactions, ...aRediger.map((c) => c.id)]);
		try {
			const brouillon = await redigerPersonne(incident, donnees);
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
			raisons = { ...raisons, [c.id]: proposition.mode === 'secours' ? raison ?? 'Remplacement mécanique.' : '' };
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
		verification(id: string) { return verifications[id] ?? []; },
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
			if (libre(registre.incidents[c.incident])) agir({ type: 'approuver', ...versionDe(c) });
		},
		approuverPage(faitId: string, sectionId: string) {
			const page = correctionPage(faitId, sectionId);
			if (page && libre(page.incident)) agir({ type: 'approuver', ...versionDe(page.correction) });
		},
		toutApprouver(faitId: string) {
			const i = incidents.get(faitId);
			if (i && Object.values(i.corrections).some((c) => c.etat === 'proposee') && libre(i)) agir({ type: 'approuverTout', incident: i.id, version: i.version });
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
		verifier(idIncident?: string) {
			const cible = idIncident ? [...incidents.values()].find((i) => i.id === idIncident) : incidentChoisi;
			if (!cible) return;
			const { id, resolution } = cible;
			const avant = avants.get(resolution);
			if (!avant) {
				ctx.dire('L’instantané avant la décision est indisponible.');
				return;
			}
			verifications = { ...verifications, [id]: verifierApresResolution(donnees, ctx.faits(), resolution, avant) };
		}
	};

	/** Called only by the session's decision lifecycle, never by the panel. */
	const cycle = {
		approbation(e: Approbation) {
			const i = incidents.get(e.fait);
			if (!i || i.statut !== 'ouvert') return;
			for (const c of Object.values(i.corrections)) {
				const touche = c.cible.type === 'page' ? e.pages.includes(clePage(i.fait, c.cible.section))
					: c.cible.recus.some((id) => e.personnes.includes(id));
				if (!touche) continue;
				if (e.type === 'desapprobation' && c.etat === 'approuvee') agir({ type: 'desapprouver', id: c.id }, false);
				if (e.type === 'approbation' && c.etat === 'proposee') agir({ type: 'approuver', ...versionDe(c) }, false);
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
				const avant = instantaneReponses(faits, donnees.sections);
				if (!agir({ type: 'ouvrir', resolution, impact })) return false;
				avants.set(resolution, avant);
				return true;
			} catch (erreur) {
				ctx.dire(messageErreur(erreur));
				return false;
			}
		},
		/** Once the decided fact is in place: draft the page fixes, then ask for the notes to people. */
		preparer(faitId: string, restaurer = false) {
			const incident = incidents.get(faitId);
			if (!incident) throw new Error(`Fait ${faitId} : aucun incident ouvert`);
			const ancien = restaurer ? Object.values(registre.incidents).findLast((i) => i.id !== incident.id &&
				i.fait === faitId && i.resolution.valeur === incident.resolution.valeur) : undefined;
			for (const c of Object.values(incident.corrections)) {
				const precedente = ancien && Object.values(ancien.corrections).find((p) => memeCible(p, c));
				if (precedente?.proposition && (precedente.etat === 'approuvee' ||
					(precedente.etat === 'obsolete' && precedentEtatApprouve(precedente)))) {
					if (agir({ type: 'proposer', id: c.id, proposition: precedente.proposition })) {
						agir({ type: 'approuver', ...versionDe(c) }, false);
						continue;
					}
				}
				if (c.cible.type === 'page'  && c.etat === 'a_rediger') proposerPage(c, incident);
			}
			return redigerIncident(registre.incidents[incident.id]);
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

	return { actions, cycle, couverture: () => couverture, revues: () => revues };
}
