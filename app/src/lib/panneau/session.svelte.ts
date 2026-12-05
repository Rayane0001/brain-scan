import { clePage, etat, etatFait, etatsNoeuds, repondre, trancher } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import {
	analyserImpact, appliquer, contexteCorrection, creerRecu, indexerRecus, instantaneReponses, peutRediger, rendre, secours,
	validerProposition, verifierApresResolution, versTrace
} from '@brainscan/moteur/rappel/index.ts';
import type {
	ActionRappel, CibleCorrection, Correction, Incident, InstantaneReponses, Origine, PropositionCorrection,
	RecuTrace, RegistreRappel, Resolution, ResultatVerification
} from '@brainscan/moteur/rappel/index.ts';
import type { Approbations, DonneesCerveau, Fait, Reponse } from '@brainscan/moteur/types.ts';

export type Echange = { question: string; fait: Fait | null; reponse: Reponse | null };
export type Onde = 'scan' | 'reparation' | null;
export type Session = ReturnType<typeof creerSession>;
type OptionsDecision = Pick<Resolution, 'nature' | 'effetLe' | 'valeurPrecedente' | 'exceptions'>;
type TypeCible = CibleCorrection['type'];
type Brouillon = { proposition: PropositionCorrection; raison: string | null };
type ReponseBrouillon = {
	mode: PropositionCorrection['mode'];
	proposition: Omit<PropositionCorrection, 'mode'>;
	validation: { ok: boolean; raisons: string[] };
	erreur: { type: string; message: string } | null;
};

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

async function rediger(incident: Incident, cible: TypeCible, donnees: DonneesCerveau): Promise<Brouillon> {
	const { fait, valeur, nature, effetLe } = incident.resolution;
	const contexte = contexteCorrection(incident.impact, incident.resolution, cible, donnees);
	let raison: string;
	try {
		const reponse = await fetch('/api/v1/rappel/correction', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ fait, valeur, cible, nature, effetLe })
		});
		if (!reponse.ok) throw new Error(`Rédaction indisponible (HTTP ${reponse.status}).`);
		const resultat: ReponseBrouillon = await reponse.json();
		if (resultat.validation?.ok && ['ia', 'secours', 'injecte'].includes(resultat.mode) &&
			typeof resultat.proposition?.objet === 'string' && typeof resultat.proposition?.texte === 'string') {
			return {
				proposition: { ...resultat.proposition, mode: resultat.mode },
				raison: resultat.mode === 'secours' ? resultat.erreur?.message ?? 'Rédaction IA indisponible.' : null
			};
		}
		raison = resultat.erreur?.message || resultat.validation?.raisons?.join(' ') || 'Le brouillon a été refusé.';
	} catch (erreur) {
		raison = messageErreur(erreur);
	}

	const proposition = validerProposition(secours(contexte), contexte, []);
	if (!proposition.ok) throw new Error(proposition.raisons.join(' '));
	return { proposition: { ...rendre(proposition.proposition, contexte), mode: 'secours' }, raison };
}

export function creerSession(donnees: DonneesCerveau) {
	const origine: Origine = donnees.fictif ? 'synthetique' : 'importe';
	const recusInitiaux = () => donnees.recus.map((r) => versTrace(r, origine));
	let faits = $state.raw(donnees.faits.slice());
	let recus = $state.raw<RecuTrace[]>(recusInitiaux());
	let registre = $state.raw<RegistreRappel>(registreVide());
	let selection = $state<string | null>(null);
	let chemin = $state.raw<string[]>([]);
	let onde = $state<Onde>(null);
	let echange = $state.raw<Echange | null>(null);
	let message = $state<string | null>(null);
	let redactions = $state.raw<ReadonlySet<string>>(new Set());
	let raisons = $state.raw<Record<string, string>>({});
	let verifications = $state.raw<Record<string, ResultatVerification[]>>({});
	const instantanes = new Map<string, InstantaneReponses>();
	let generation = 0;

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
		const etats = etatsNoeuds(donnees, faits, recus, approuve);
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
		const aRediger = corrections.filter((c) => !redactions.has(c.id) && peutRediger(incident, c));
		redactions = new Set([...redactions, ...aRediger.map((c) => c.id)]);
		await Promise.all([...new Set(aRediger.map((c) => c.cible.type))].map(async (type) => {
			const groupe = aRediger.filter((c) => c.cible.type === type);
			try {
				const brouillon = await rediger(incident, type, donnees);
				if (!encoreActif()) return;
				for (const c of groupe) {
					if (registre.incidents[incident.id].corrections[c.id] !== c) continue;
					if (agir({ type: 'proposer', id: c.id, proposition: brouillon.proposition, validation: { ok: true } })) {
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
					for (const c of groupe) restantes.delete(c.id);
					redactions = restantes;
				}
			}
		}));
	}

	function incidentPourRedaction(c: Correction): Incident | undefined {
		const incident = registre.incidents[c.incident];
		return incident?.statut === 'ouvert' && incident.corrections[c.id] === c && peutRediger(incident, c)
			? incident : undefined;
	}
	const versionDe = (c: Correction) => ({ id: c.id, version: c.version, incident: c.incident });

	return {
		donnees,
		get faits() { return faits; },
		get recus() { return recus; },
		get registre() { return registre; },
		get approuve() { return approuve; },
		get selection() { return selection; },
		get chemin() { return chemin; },
		get onde() { return onde; },
		get echange() { return echange; },
		get message() { return message; },
		get raisons() { return raisons; },
		get redactions() { return redactions; },
		get faitChoisi() { return faitChoisi; },
		get incidentChoisi() { return incidentChoisi; },
		get resultatsVerification() { return incidentChoisi ? verifications[incidentChoisi.id] ?? [] : []; },
		get compteurs() {
			const c = etat(faits, recus, approuve);
			const supplement = faits.filter((f) => revues.includes(f.id) && etatFait(f, recus, approuve) === 'accorde').length;
			return { ...c, accordes: c.accordes - supplement, desynchronises: c.desynchronises + supplement };
		},
		get etats() { return etats; },

		selectionner(id: string | null) { selection = id; },
		scanner() { onde = 'scan'; },
		trancher(faitId: string, valeur: string, par = 'visiteur', options?: OptionsDecision) {
			try {
				const fait = faits.find((f) => f.id === faitId);
				if (!fait) throw new Error(`Fait inconnu : ${faitId}`);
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
				onde = 'reparation';
				const incident = incidents.get(faitId)!;
				instantanes.set(incident.id, avant);
				void redigerIncident(incident);
			} catch (erreur) {
				message = messageErreur(erreur);
			}
		},
		approuver(c: Correction) { agir({ type: 'approuver', ...versionDe(c) }); },
		approuverTout(i: Incident) { agir({ type: 'approuverTout', incident: i.id, version: i.version }); },
		rejeter(id: string, motif: string) { agir({ type: 'rejeter', id, motif }); },
		revue(id: string) { agir({ type: 'revue', id }); },
		peutRediger(c: Correction) { return !!incidentPourRedaction(c); },
		reprendreRedaction(c: Correction) {
			const incident = incidentPourRedaction(c);
			if (incident) void redigerIncident(incident, [c]);
		},
		envoyer(id: string) { agir({ type: 'envoyer', id }); },
		envoyerTout(i: Incident) {
			const corrections = Object.values(registre.incidents[i.id]?.corrections ?? {});
			for (const c of corrections) {
				if (c.cible.type === 'personne' && c.etat === 'approuvee' && !agir({ type: 'envoyer', id: c.id })) break;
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
		demander(question: string, destinataire = 'visiteur', via = 'assistant intégré') {
			const trouve = rechercher(question, { noeuds: donnees.noeuds, faits });
			chemin = trouve.chemin;
			const fait = faits.find((f) => f.id === trouve.faits[0]) ?? null;
			try {
				const reponse = fait ? repondre(fait, donnees.sections) : null;
				if (fait && reponse) {
					const recu = creerRecu({ question, fait, reponse, destinataire, via, date: new Date().toISOString(), origine: 'session' }, recus, donnees.sections);
					if (recu) recus = [...recus, recu];
				}
				if (fait) selection = fait.id;
				echange = { question, fait, reponse };
				message = null;
			} catch (erreur) {
				echange = null;
				message = messageErreur(erreur);
			}
		},
		remettreAZero() {
			generation++;
			instantanes.clear();
			faits = donnees.faits.slice();
			recus = recusInitiaux();
			registre = registreVide();
			redactions = new Set();
			raisons = {};
			verifications = {};
			selection = null;
			chemin = [];
			onde = null;
			echange = null;
			message = null;
		}
	};
}
