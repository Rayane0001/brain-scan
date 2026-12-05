import type {
	ActionRappel, CibleCorrection, Correction, EtatCorrection, EvenementAudit, Incident,
	PropositionCorrection, RegistreRappel
} from './types.ts';

type Resultat = { registre: RegistreRappel } | { refus: string };
type Changement = readonly [Correction, EtatCorrection, PropositionCorrection?];

const enAttente = (c: Correction) =>
	c.etat === 'a_rediger' || c.etat === 'proposee' || c.etat === 'revue_manuelle' ||
	(c.etat === 'approuvee' && c.cible.type === 'personne');

function propositionValide(p: PropositionCorrection | null): p is PropositionCorrection {
	return !!p && typeof p.objet === 'string' && p.objet.length <= 240 && !!p.objet.trim() &&
		typeof p.texte === 'string' && p.texte.length <= 4096 && !!p.texte.trim() &&
		(p.mode === 'ia' || p.mode === 'secours' || p.mode === 'injecte');
}

function initialiserCorrections(incident: Incident): Record<string, Correction> {
	const corrections: Record<string, Correction> = {};
	let numero = 0;
	const ajouter = (cible: CibleCorrection, etat: EtatCorrection) => {
		const id = `${incident.id}:C${++numero}`;
		corrections[id] = { id, incident: incident.id, version: incident.version, cible, etat, proposition: null, journal: [] };
	};

	const pages = new Map(incident.impact.pages.map((page) => [page.section, page]));
	for (const page of pages.values()) {
		ajouter({ type: 'page', section: page.section }, page.sectionInconnue ? 'revue_manuelle' : 'a_rediger');
	}

	const personnes = new Map<string, { erreurs: string[]; aRevoir: string[] }>();
	for (const { recu, classement } of incident.impact.recus) {
		if (classement !== 'errone' && classement !== 'incertain' && classement !== 'invalide') continue;
		if (typeof recu.destinataire !== 'string' || !recu.destinataire.trim() || typeof recu.id !== 'string' || !recu.id.trim()) continue;
		const groupe = personnes.get(recu.destinataire) ?? { erreurs: [], aRevoir: [] };
		(classement === 'errone' ? groupe.erreurs : groupe.aRevoir).push(recu.id);
		personnes.set(recu.destinataire, groupe);
	}
	for (const [destinataire, { erreurs, aRevoir }] of personnes) {
		const recus = [...new Set(erreurs.length ? erreurs : aRevoir)];
		ajouter({ type: 'personne', destinataire, recus }, erreurs.length ? 'a_rediger' : 'revue_manuelle');
	}
	return corrections;
}

function mettreAJour(
	registre: RegistreRappel, incident: Incident, t: string, type: EvenementAudit['type'],
	changements: readonly Changement[] = [], decision?: string
): RegistreRappel {
	const evenement = (correction: string | null): EvenementAudit =>
		({ t, type, incident: incident.id, correction, version: incident.version, ...(decision ? { decision } : {}) });
	const corrections = { ...incident.corrections };
	const journal = [...registre.journal];
	if (changements.length === 0) journal.push(evenement(null));
	for (const [correction, etat, proposition] of changements) {
		const entree = evenement(correction.id);
		corrections[correction.id] = {
			...correction,
			etat,
			proposition: proposition ? { ...proposition } : correction.proposition,
			journal: [...correction.journal, entree]
		};
		journal.push(entree);
	}
	return { incidents: { ...registre.incidents, [incident.id]: { ...incident, corrections } }, journal };
}

function ouvrir(registre: RegistreRappel, action: Extract<ActionRappel, { type: 'ouvrir' }>, t: string): Resultat {
	const { resolution, impact } = action;
	const precedent = Object.values(registre.incidents).filter((i) => i.fait === resolution.fait)
		.reduce<Incident | undefined>((dernier, i) => !dernier || i.version > dernier.version ? i : dernier, undefined);
	const version = (precedent?.version ?? 0) + 1;
	if (impact.fait !== resolution.fait || impact.version !== version || resolution.version !== version) {
		return { refus: `Le fait, l’impact et la décision doivent correspondre à la version ${version}.` };
	}
	if (precedent?.statut === 'ouvert') {
		const changements = Object.values(precedent.corrections).filter(enAttente).map((c) => [c, 'obsolete'] as const);
		registre = mettreAJour(registre, { ...precedent, statut: 'clos' }, t, 'obsolete', changements);
	}
	const incident: Incident = {
		id: `I-${JSON.stringify(resolution.fait)}-v${version}`, fait: resolution.fait, version,
		resolution, impact, statut: 'ouvert', corrections: {}
	};
	incident.corrections = initialiserCorrections(incident);
	return { registre: mettreAJour(registre, incident, t, 'ouvrir', [], resolution.decision) };
}

export function peutRediger(incident: Incident, correction: Correction): boolean {
	if (correction.etat === 'a_rediger') return true;
	if (correction.etat !== 'revue_manuelle') return false;
	const cible = correction.cible;
	return cible.type === 'page'
		? incident.impact.pages.some((page) => page.section === cible.section && !page.sectionInconnue)
		: incident.impact.recus.some(({ recu, classement }) =>
			classement === 'errone' && recu.destinataire === cible.destinataire);
}

export function appliquer<A extends ActionRappel>(reg: RegistreRappel, action: A, maintenant: string): Resultat {
	if (action.type === 'ouvrir') return ouvrir(reg, action, maintenant);
	if (action.type === 'clore' || action.type === 'approuverTout' || action.type === 'rouvrir') {
		const incident = Object.hasOwn(reg.incidents, action.incident) ? reg.incidents[action.incident] : undefined;
		if (!incident || incident.statut !== 'ouvert') return { refus: 'Incident absent ou clos.' };
		const corrections = Object.values(incident.corrections);
		// The decision is taken back: nothing it set in motion may still go out, an approved page fix included.
		if (action.type === 'rouvrir') {
			const changements = corrections.filter((c) => enAttente(c) || c.etat === 'approuvee').map((c) => [c, 'obsolete'] as const);
			return { registre: mettreAJour(reg, { ...incident, statut: 'clos' }, maintenant, 'rouvrir', changements, action.decision) };
		}
		if (action.type === 'clore') {
			if (corrections.some(enAttente)) return { refus: 'Des corrections sont encore en attente.' };
			return { registre: mettreAJour(reg, { ...incident, statut: 'clos' }, maintenant, action.type) };
		}
		if (action.version !== incident.version) return { refus: 'Version de décision périmée.' };
		const changements = corrections.filter((c) =>
			c.etat === 'proposee' && c.incident === incident.id && c.version === incident.version && propositionValide(c.proposition)
		).map((c) => [c, 'approuvee'] as const);
		if (!changements.length) return { refus: 'Aucune proposition valide à approuver.' };
		return { registre: mettreAJour(reg, incident, maintenant, action.type, changements) };
	}

	const incident = Object.values(reg.incidents).find((i) => Object.hasOwn(i.corrections, action.id));
	const correction = incident?.corrections[action.id];
	if (!incident || !correction || incident.statut !== 'ouvert' ||
		correction.incident !== incident.id || correction.version !== incident.version) {
		return { refus: 'Correction absente, périmée ou rattachée à un incident clos.' };
	}
	const changer = (etat: EtatCorrection, proposition?: PropositionCorrection): Resultat =>
		({ registre: mettreAJour(reg, incident, maintenant, action.type, [[correction, etat, proposition]]) });

	switch (action.type) {
		case 'proposer':
			if (peutRediger(incident, correction) && propositionValide(action.proposition)) {
				return changer('proposee', action.proposition);
			}
			break;
		case 'approuver':
			if (action.version !== incident.version || (action.incident !== undefined && action.incident !== incident.id)) {
				return { refus: 'La version ou l’incident de la proposition ne correspond pas.' };
			}
			if (correction.etat === 'proposee' && propositionValide(correction.proposition)) return changer('approuvee');
			break;
		case 'desapprouver':
			if (action.version === incident.version && correction.etat === 'approuvee') return changer('proposee');
			break;
		case 'envoyer':
			if (correction.etat === 'approuvee' && correction.cible.type === 'personne' && propositionValide(correction.proposition)) {
				return changer('envoyee_simulee');
			}
			break;
		case 'rejeter':
			if (enAttente(correction) && action.motif.trim()) return changer('rejetee');
			break;
		case 'revue':
			if (enAttente(correction) && correction.etat !== 'revue_manuelle') return changer('revue_manuelle');
			break;
	}
	return { refus: 'Transition de correction interdite.' };
}

export function progression(incident: Incident): Record<EtatCorrection, number> {
	const compteurs: Record<EtatCorrection, number> = {
		a_rediger: 0, proposee: 0, approuvee: 0, envoyee_simulee: 0, rejetee: 0, revue_manuelle: 0, obsolete: 0
	};
	for (const { etat } of Object.values(incident.corrections)) compteurs[etat]++;
	return compteurs;
}
