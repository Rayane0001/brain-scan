import { progression, type Incident, type RegistreRappel } from '@brainscan/moteur/rappel/index.ts';

// Where an incident stands in its lifecycle, read from the engine's own counts. Nothing here changes a state.

export const ETAPES = [
	'Incident identifié', 'Décision enregistrée', 'Impact analysé', 'Corrections préparées', 'Cas douteux examinés',
	'Approbation', 'Envoi simulé', 'Vérification', 'Clôture'
] as const;

export type Cycle = {
	/** One flag per step of ETAPES. */
	faites: boolean[];
	/** Index of the first step not done, or ETAPES.length when all are. */
	courante: number;
	/** The decision was taken back: the incident was closed without being repaired. */
	remplace: boolean;
};

export function cycleIncident(incident: Incident, registre: RegistreRappel, verifie: boolean): Cycle {
	const p = progression(incident);
	const personnesApprouvees = Object.values(incident.corrections)
		.some((c) => c.etat === 'approuvee' && c.cible.type === 'personne');
	const remplace = registre.journal.some((e) => e.incident === incident.id && (e.type === 'rouvrir' || e.type === 'obsolete'));
	const clos = incident.statut === 'clos';
	const faites = [
		true,
		true,
		true,
		p.a_rediger === 0,
		p.revue_manuelle === 0,
		p.a_rediger === 0 && p.proposee === 0 && p.revue_manuelle === 0,
		p.a_rediger === 0 && p.proposee === 0 && p.revue_manuelle === 0 && !personnesApprouvees,
		verifie,
		clos && !remplace
	];
	const premiere = faites.indexOf(false);
	return { faites, courante: premiere === -1 ? faites.length : premiere, remplace };
}

/** The one next thing a human should do on this incident, in plain words. */
export function prochaineAction(incident: Incident, cycle: Cycle): string {
	if (cycle.remplace) return 'Décision reprise : cet incident est remplacé par la nouvelle version.';
	const p = progression(incident);
	if (incident.statut === 'clos') return 'Incident clos : rien d’autre à faire.';
	if (p.revue_manuelle) return `Examiner ${p.revue_manuelle} correction${p.revue_manuelle > 1 ? 's' : ''} en revue manuelle.`;
	if (p.proposee) return `Relire et approuver ${p.proposee} correction${p.proposee > 1 ? 's' : ''} proposée${p.proposee > 1 ? 's' : ''}.`;
	if (p.a_rediger) return `Rédiger ${p.a_rediger} correction${p.a_rediger > 1 ? 's' : ''}.`;
	if (!cycle.faites[6]) return 'Lancer l’envoi simulé des corrections approuvées.';
	if (!cycle.faites[7]) return 'Vérifier les réponses après la décision.';
	return 'Clore l’incident.';
}
