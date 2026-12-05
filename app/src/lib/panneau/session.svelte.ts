import { clePage, etat, etatFait, etatsNoeuds, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import {
	analyserImpact, appliquer, contexteCorrection, creerRecu, indexerRecus, instantaneReponses, peutRediger, rendre, secours,
	verifierApresResolution, versTrace
} from '@brainscan/moteur/rappel/index.ts';
import type {
	ActionRappel, Correction, Incident, InstantaneReponses, Origine, PropositionCorrection,
	RecuTrace, RegistreRappel, Resolution, ResultatVerification
} from '@brainscan/moteur/rappel/index.ts';
import type { Approbations, DonneesCerveau, Fait, Reponse } from '@brainscan/moteur/types.ts';

import { redigerPersonne } from '#lib/assistant/rappel.ts';
import { correctionValide, corrigerPassage } from '#lib/assistant/reparation.ts';

/** One question asked to the assistant. `fait: null` = nothing in the brain matches. */
export type Echange = {
	question: string;
	fait: Fait | null;
	reponse: Reponse | null;
	par: 'recherche' | 'ia';
	recu: string | null;
	panne: string | null;
};
/** What the session asks a model. Left out, everything still works, without free-form routing or rewording. */
export type IA = {
	nom: string;
	router(question: string): Promise<string | null>;
	rediger(fait: string, section: string, verite: string): Promise<string>;
};
export type Onde = 'scan' | 'reparation' | null;
export type Session = ReturnType<typeof creerSession>;

type OptionsDecision = Pick<Resolution, 'nature' | 'effetLe' | 'valeurPrecedente' | 'exceptions'>;

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const registreVide = (): RegistreRappel => ({ incidents: {}, journal: [] });
const couvert = new Set(['juste', 'perime', 'exception', 'deja_corrige']);
const messageErreur = (erreur: unknown) => erreur instanceof Error ? erreur.message : String(erreur);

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
 * The single place where state changes. The brain and the panel only read it and call its actions;
 * every rule lives in the engine. State stays in the visitor's browser: two visitors never collide.
 */
export function creerSession(donnees: DonneesCerveau, ia?: IA) {
	// Raw state, replaced on every change: the 3D brain reads these lists and deep proxies would slow it down.
	let faits = $state.raw(copie(donnees.faits));
	const origine: Origine = donnees.fictif ? 'synthetique' : 'importe';
	const recusInitiaux = () => donnees.recus.map((r) => versTrace(r, origine));
	let recus = $state.raw<RecuTrace[]>(recusInitiaux());
	let registre = $state.raw<RegistreRappel>(registreVide());
	let noeuds = $state.raw(copie(donnees.noeuds));
	let liens = $state.raw(copie(donnees.liens));

	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let attente = $state(false);
	let panne = $state<string | null>(null);
	let message = $state<string | null>(null);
	let redactions = $state.raw<ReadonlySet<string>>(new Set());
	let raisons = $state.raw<Record<string, string>>({});
	let verifications = $state.raw<Record<string, ResultatVerification[]>>({});
	const instantanes = new Map<string, InstantaneReponses>();
	let generation = 0;

	const section = (id: string) => {
		const s = donnees.sections.find((x) => x.id === id);
		if (!s) throw new Error(`Section inconnue : ${id}`);
		return s;
	};
	const leFait = (id: string) => {
		const f = faits.find((x) => x.id === id);
		if (!f) throw new Error(`Fait inconnu : ${id}`);
		return f;
	};
	const leLien = (source: string, cible: string) => {
		const l = liens.find((x) => x.source === source && x.cible === cible);
		if (!l) throw new Error(`Lien inconnu : ${source} → ${cible}`);
		// A page stating a fact comes from the documents: it changes by re-importing them, not by hand.
		if (l.type === 'enonce') throw new Error('Un lien tiré des documents ne se modifie pas à la main');
		return l;
	};

	const faitChoisi = $derived(
		faits.find((f) => f.id === selection) ?? faits.find((f) => f.enonces.some((e) => e.section === selection)) ?? null
	);
	const incidents = $derived(derniersIncidents(registre));
	const incidentChoisi = $derived(faitChoisi ? incidents.get(faitChoisi.id) ?? null : null);
	const approuve = $derived(recueillirApprobations(incidents.values()));
	const revues = $derived.by(() => {
		const recusTraites = new Set(approuve.personnes);
		return [...incidents.values()].filter((i) => i.statut === 'ouvert' && (
			i.impact.recus.some(({ recu, classement }) =>
				(classement === 'incertain' || classement === 'invalide') && !recusTraites.has(recu.id)
			) || Object.values(i.corrections).some((c) => c.etat === 'revue_manuelle')
		)).map((i) => i.fait);
	});
	const etats = $derived.by(() => {
		const etats = etatsNoeuds({ noeuds }, faits, recus, approuve);
		for (const id of revues) if (etats[id] === 'accorde') etats[id] = 'desynchronise';
		return etats;
	});

	function agir(action: ActionRappel): boolean {
		const resultat = appliquer(registre, action, new Date().toISOString());
		if ('refus' in resultat) {
			message = resultat.refus;
			return false;
		}
		registre = resultat.registre;
		message = null;
		return true;
	}

	async function redigerIncident(
		incident: Incident,
		corrections = Object.values(incident.corrections).filter((c) => c.etat === 'a_rediger')
	) {
		const courante = generation;
		const encoreActif = () => generation === courante && registre.incidents[incident.id]?.statut === 'ouvert';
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
			if (encoreActif()) message = messageErreur(erreur);
		} finally {
			if (generation === courante) {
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
		const enonce = leFait(incident.fait).enonces.find((e) => e.section === cible.section && e.valeur !== incident.resolution.valeur);
		if (!enonce) throw new Error('Passage à corriger introuvable.');
		return { enonce, section: section(cible.section) };
	}

	function proposerPage(c: Correction, incident: Incident, texte?: string, raison?: string) {
		const passage = pagePour(c, incident);
		const valeur = incident.resolution.valeur;
		let proposition: PropositionCorrection;
		if (texte !== undefined && correctionValide(texte, passage.enonce, valeur, passage.section.texte)) {
			proposition = { objet: passage.section.titre, texte, mode: 'ia' };
		} else {
			const ctx = contexteCorrection(incident.impact, incident.resolution, 'page', donnees);
			const repli = rendre(secours(ctx), ctx);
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

	const correctionPage = (faitId: string, sectionId: string) => {
		const incident = incidents.get(faitId);
		const correction = Object.values(incident?.corrections ?? {}).find((c) =>
			c.cible.type === 'page' && c.cible.section === sectionId);
		return incident && correction ? { incident, correction } : null;
	};

	function envoyerTout(i: Incident) {
		const corrections = Object.values(registre.incidents[i.id]?.corrections ?? {});
		for (const c of corrections) {
			if (c.cible.type === 'personne' && c.etat === 'approuvee' && !agir({ type: 'envoyer', id: c.id })) break;
		}
	}

	return {
		donnees,
		/** Name of the connected model, or null when the session runs without AI. */
		modele: ia?.nom ?? null,
		section,
		get faits() { return faits; },
		get recus() { return recus; },
		get noeuds() { return noeuds; },
		get liens() { return liens; },
		get approuve() { return approuve; },
		get selection() { return selection; },
		get chemin() { return chemin; },
		get onde() { return onde; },
		get echange() { return echange; },
		get attente() { return attente; },
		get panne() { return panne; },
		get faitChoisi() { return faitChoisi; },
		get noeudChoisi() { return noeuds.find((n) => n.id === selection) ?? null; },
		get compteurs() {
			const c = etat(faits, recus, approuve);
			const supplement = faits.filter((f) => revues.includes(f.id) && etatFait(f, recus, approuve) === 'accorde').length;
			return { ...c, accordes: c.accordes - supplement, desynchronises: c.desynchronises + supplement };
		},
		get etats() { return etats; },
		get registre() { return registre; },
		get message() { return message; },
		get raisons() { return raisons; },
		get redactions() { return redactions; },
		get incidentChoisi() { return incidentChoisi; },
		get resultatsVerification() { return incidentChoisi ? verifications[incidentChoisi.id] ?? [] : []; },
		get aReparer() {
			return {
				pages: incidentChoisi?.impact.pages ?? [],
				personnes: incidentChoisi?.impact.recus.filter((r) => r.classement === 'errone').map((r) => r.recu) ?? []
			};
		},
		get corrections() {
			if (!incidentChoisi) return [];
			const incident = incidentChoisi;
			return Object.values(incident.corrections).flatMap((c) => {
				if (c.cible.type !== 'page' || !c.proposition) return [];
				const passage = pagePour(c, incident);
				return [{
					...passage, cle: clePage(incident.fait, passage.section.id), texte: c.proposition.texte,
					parIA: c.proposition.mode === 'ia', valide: correctionValide(c.proposition.texte, passage.enonce, incident.resolution.valeur, passage.section.texte),
					approuvee: c.etat === 'approuvee'
				}];
			});
		},
		get envois() {
			return [...incidents.values()].flatMap((i) => Object.values(i.corrections).flatMap((c) => {
				if (c.etat !== 'envoyee_simulee' || c.cible.type !== 'personne' || !c.proposition) return [];
				const [id] = c.cible.recus;
				const recu = recus.find((r) => r.id === id);
				return recu ? [{ recu, texte: c.proposition.texte }] : [];
			}));
		},

		selectionner(id: string | null) {
			selection = id;
		},
		scanner() {
			onde = 'scan';
		},
		trancher(faitId: string, valeur: string, par = 'visiteur', options?: OptionsDecision) {
			try {
				const fait = leFait(faitId);
				const nature = options?.nature ?? 'correction';
				const effetLe = nature === 'changement' ? options?.effetLe ?? null : null;
				if (nature === 'changement' && !effetLe) throw new Error('Choisissez la date d’entrée en vigueur.');
				const precedent = incidents.get(faitId);
				const avant = instantaneReponses(faits, donnees.sections);
				const decide = trancher(fait, valeur, par, recus).fait;
				const resolution: Resolution = {
					fait: faitId, valeur, par, nature, effetLe, decideLe: new Date().toISOString(),
					valeurPrecedente: nature === 'changement' ? options?.valeurPrecedente ?? null : null,
					exceptions: options?.exceptions ?? [], version: (precedent?.version ?? 0) + 1
				};
				const dejaCorriges = new Set<string>();
				for (const i of Object.values(registre.incidents)) {
					if (i.fait !== faitId || i.resolution.valeur !== valeur) continue;
					for (const c of Object.values(i.corrections)) {
						if (c.etat === 'envoyee_simulee' && c.cible.type === 'personne') {
							for (const id of c.cible.recus) dejaCorriges.add(id);
						}
					}
				}
				const impact = analyserImpact({ faits, sections: donnees.sections }, resolution, indexerRecus(recus), dejaCorriges);
				if (!agir({ type: 'ouvrir', resolution, impact })) return;
				faits = faits.map((f) => f.id === faitId ? decide : f);
				selection = faitId;
				onde = 'reparation';
				if (echange?.fait?.id === faitId) echange = null;
				const incident = incidents.get(faitId)!;
				instantanes.set(incident.id, avant);
				for (const c of Object.values(incident.corrections)) {
					if (c.cible.type === 'page' && c.etat === 'a_rediger') proposerPage(c, incident);
				}
				return redigerIncident(incident);
			} catch (erreur) {
				message = messageErreur(erreur);
			}
		},
		approuver(c: Correction) { agir({ type: 'approuver', ...versionDe(c) }); },
		approuverPage(faitId: string, sectionId: string) {
			const page = correctionPage(faitId, sectionId);
			if (page) agir({ type: 'approuver', ...versionDe(page.correction) });
		},
		toutApprouver(faitId: string) {
			const i = incidents.get(faitId);
			if (i) agir({ type: 'approuverTout', incident: i.id, version: i.version });
		},
		prevenir(recuId: string) {
			const recu = recus.find((r) => r.id === recuId);
			const i = recu && incidents.get(recu.fait);
			const c = i && Object.values(i.corrections).find((c) => c.cible.type === 'personne' && c.cible.recus.includes(recuId));
			if (c) agir({ type: 'envoyer', id: c.id });
		},
		rejeter(id: string, motif: string) { agir({ type: 'rejeter', id, motif }); },
		revue(id: string) { agir({ type: 'revue', id }); },
		peutRediger(c: Correction) {
			const i = incidentPourRedaction(c);
			return !!i;
		},
		reprendreRedaction(c: Correction) {
			const i = incidentPourRedaction(c);
			if (!i) return;
			if (c.cible.type === 'page') proposerPage(c, i);
			else void redigerIncident(i, [c]);
		},
		envoyerTout(faitId: string) {
			const i = incidents.get(faitId);
			if (i) envoyerTout(i);
		},
		async reformuler(faitId: string, sectionId: string) {
			const page = correctionPage(faitId, sectionId);
			if (!ia || !page) {
				panne = 'Reformulation impossible : pas de modèle, ou fait non tranché.';
				return;
			}
			const { incident, correction } = page;
			if (redactions.has(correction.id)) return;
			if (correction.etat === 'proposee' && !agir({ type: 'revue', id: correction.id })) return;
			const cible = registre.incidents[incident.id].corrections[correction.id];
			if (!incidentPourRedaction(cible)) return;
			const courante = generation;
			const encoreActive = () => courante === generation && !!incidentPourRedaction(cible);
			redactions = new Set([...redactions, cible.id]);
			panne = null;
			try {
				const texte = await ia.rediger(faitId, sectionId, incident.resolution.valeur);
				if (encoreActive()) proposerPage(cible, incident, texte, 'Reformulation rejetée par le contrôle du passage.');
			} catch (e) {
				if (encoreActive()) {
					panne = messageErreur(e);
					proposerPage(cible, incident, undefined, panne);
				}
			} finally {
				if (courante === generation) redactions = new Set([...redactions].filter((id) => id !== cible.id));
			}
		},
		clore(incident: string) { agir({ type: 'clore', incident }); },
		verifier() {
			if (!incidentChoisi) return;
			const { id, resolution } = incidentChoisi;
			const avant = instantanes.get(id);
			if (!avant) {
				message = 'L’instantané avant la décision est indisponible.';
				return;
			}
			verifications = { ...verifications, [id]: verifierApresResolution(donnees, faits, resolution, avant) };
		},

		/**
		 * Ask the assistant. The search finds the fact; a model is asked only when the search finds nothing.
		 * Either way the value comes from the engine. A given value leaves a receipt; a refusal or a miss leaves none.
		 */
		async demander(question: string, destinataire = 'visiteur', via = 'assistant intégré') {
			const courante = generation;
			const trouve = rechercher(question, { noeuds, faits });
			let id: string | null = trouve.faits[0] ?? null;
			let par: Echange['par'] = 'recherche';
			let enPanne: string | null = null;
			if (!id && ia) {
				attente = true;
				try {
					id = await ia.router(question);
					par = 'ia';
				} catch (e) {
					enPanne = messageErreur(e);
				} finally {
					if (courante === generation) attente = false;
				}
			}

			if (courante !== generation) return;
			const fait = faits.find((f) => f.id === id) ?? null;
			const reponse = fait ? repondre(fait, donnees.sections) : null;
			let recu: string | null = null;
			if (fait && reponse) {
				try {
					const trace = creerRecu({
						question, fait, reponse, destinataire, via, date: new Date().toISOString(), origine: 'session'
					}, recus, donnees.sections);
					if (trace) {
						recus = [...recus, trace];
						recu = trace.id;
					}
				} catch (e) {
					message = messageErreur(e);
					return;
				}
			}
			message = null;
			chemin = fait ? [...fait.enonces.map((e) => e.section), fait.id] : [];
			if (fait) selection = fait.id;
			echange = { question, fait, reponse, par, recu, panne: enPanne };
		},

		renommer(id: string, libelle: string) {
			if (!libelle.trim()) throw new Error('Un nœud doit garder un libellé');
			noeuds = noeuds.map((n) => (n.id === id ? { ...n, libelle: libelle.trim() } : n));
		},
		/** A link drawn by hand between two nodes. Already linked, or the same node twice: nothing happens. */
		lier(source: string, cible: string) {
			const deja = liens.some((l) => (l.source === source && l.cible === cible) || (l.source === cible && l.cible === source));
			if (source === cible || deja) return;
			liens = [...liens, { source, cible, type: 'depend', valide: true }];
		},
		validerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.map((l) => (l === lien ? { ...l, valide: true } : l));
		},
		supprimerLien(source: string, cible: string) {
			const lien = leLien(source, cible);
			liens = liens.filter((l) => l !== lien);
		},

		remettreAZero() {
			generation++;
			instantanes.clear();
			faits = copie(donnees.faits);
			recus = recusInitiaux();
			noeuds = copie(donnees.noeuds);
			liens = copie(donnees.liens);
			registre = registreVide();
			redactions = new Set();
			raisons = {};
			verifications = {};
			message = null;
			attente = false;
			selection = null;
			chemin = [];
			onde = null;
			echange = null;
			panne = null;
		}
	};
}
