import { enConflit } from '@brainscan/moteur/moteur.ts';
import type { DonneesCerveau, Fait, Section } from '@brainscan/moteur/types.ts';
import { jourISO } from '../provenance.ts';
import type { Melange } from '../synthese.ts';
import type { ExceptionValidee, NatureResolution, Resolution } from '../types.ts';

export type ParametresSynthese = { graine: number; taille: number; melange: Melange };
export type ScenarioConstruit = { donnees: Pick<DonneesCerveau, 'faits' | 'sections'>; resolution: Resolution; parametres: ParametresSynthese };
export type ModeleScenario = { id: string; titre: string; resume: string; construire(): ScenarioConstruit };

const vide: Melange = { correct: 0, incorrect: 0, historique: 0, sansRapport: 0, sansDate: 0, doublonDestinataire: 0, repete: 0, malforme: 0 };
type Source = { page: string; titre: string; valeur: string; citation: string };
type Decision = { valeur: string; decideLe: string; nature: NatureResolution; effetLe?: string; valeurPrecedente?: string; exceptions?: ExceptionValidee[] };

/** Every case owns its fact, sections, values and dates: none is borrowed from a real corpus. */
function cas(id: string, sujet: string, unite: string, sources: Source[], d: Decision, parametres: { graine: number; taille: number; melange: Partial<Melange> }): ScenarioConstruit {
	const sections: Section[] = sources.map((s, i) => ({
		id: `S-${id}-${i + 1}`, page: s.page, titre: s.titre, url: '', commit: 'bibliotheque-1', texte: `${s.titre}. ${s.citation}.`
	}));
	const fait: Fait = {
		id: `F-${id}`, sujet, unite, verite: null, tranche_par: null,
		enonces: sources.map((s, i) => ({ section: sections[i].id, valeur: s.valeur, citation: s.citation }))
	};
	return {
		donnees: { faits: [fait], sections },
		resolution: {
			fait: fait.id, valeur: d.valeur, par: 'bibliothèque', decideLe: d.decideLe, nature: d.nature,
			effetLe: d.effetLe ?? null, valeurPrecedente: d.valeurPrecedente ?? null, exceptions: d.exceptions ?? [], version: 1
		},
		parametres: { graine: parametres.graine, taille: parametres.taille, melange: { ...vide, ...parametres.melange } }
	};
}

// The generator names recipients synth-000001, synth-000002…: these exceptions target the first twenty.
const exceptionsFormation = Array.from({ length: 20 }, (_, i) => ({
	destinataire: `synth-${String(i + 1).padStart(6, '0')}`, valeur: '1200', motif: 'Accord individuel signé avant la décision'
}));

export const BIBLIOTHEQUE: readonly ModeleScenario[] = Object.freeze([
	{
		id: 'erreur-historique', titre: 'Erreur historique',
		resume: 'Une FAQ annonçait un délai faux : chaque réponse « 10 jours » était déjà fausse le jour où elle a été donnée.',
		construire: () => cas('erreur-historique', 'Délai de rétractation d’une commande fournisseur', 'jours', [
			{ page: 'Conditions générales d’achat', titre: 'Rétractation', valeur: '14', citation: '14 jours pour se rétracter' },
			{ page: 'FAQ achats', titre: 'Annuler une commande', valeur: '10', citation: '10 jours pour se rétracter' }
		], { valeur: '14', decideLe: '2026-10-15', nature: 'correction' },
		{ graine: 101, taille: 500, melange: { correct: 45, incorrect: 45, sansDate: 5, malforme: 5 } })
	},
	{
		id: 'changement-prospectif', titre: 'Changement de règle',
		resume: 'L’ancienneté donne trois jours depuis avril : les réponses « 2 » données avant étaient justes, celles d’après sont fausses.',
		construire: () => cas('changement-prospectif', 'Jours de congé d’ancienneté après cinq ans', 'jours', [
			{ page: 'Accord d’entreprise', titre: 'Congés d’ancienneté', valeur: '2', citation: '2 jours de congé supplémentaires' },
			{ page: 'Avenant au règlement', titre: 'Ancienneté', valeur: '3', citation: '3 jours de congé supplémentaires' }
		], { valeur: '3', decideLe: '2026-09-15', nature: 'changement', effetLe: '2026-04-01', valeurPrecedente: '2' },
		{ graine: 202, taille: 600, melange: { correct: 30, incorrect: 20, historique: 40, sansDate: 5, doublonDestinataire: 5 } })
	},
	{
		id: 'exception-approuvee', titre: 'Exception approuvée',
		resume: 'Vingt personnes gardent légitimement l’ancien budget de formation : leurs réponses sont préservées, pas corrigées.',
		construire: () => cas('exception-approuvee', 'Budget de formation annuel par personne', '€', [
			{ page: 'Politique formation', titre: 'Budget individuel', valeur: '1500', citation: '1500 € par an' },
			{ page: 'Note de la direction', titre: 'Formation', valeur: '1200', citation: '1200 € par an' }
		], { valeur: '1500', decideLe: '2026-06-30', nature: 'correction', exceptions: exceptionsFormation },
		{ graine: 303, taille: 400, melange: { correct: 40, incorrect: 60 } })
	},
	{
		id: 'sources-conflictuelles', titre: 'Sources en conflit',
		resume: 'Trois pages donnent trois délais de paiement : deux pages sont à corriger, et chaque valeur fausse touche des personnes.',
		construire: () => cas('sources-conflictuelles', 'Délai de paiement des fournisseurs', 'jours', [
			{ page: 'Procédure comptable', titre: 'Paiement', valeur: '45', citation: 'payées sous 45 jours' },
			{ page: 'Guide fournisseurs', titre: 'Délais', valeur: '30', citation: 'payées sous 30 jours' },
			{ page: 'Wiki trésorerie', titre: 'Échéances', valeur: '60', citation: 'payées sous 60 jours' },
			{ page: 'Contrat type', titre: 'Article paiement', valeur: '45', citation: 'payées sous 45 jours' }
		], { valeur: '45', decideLe: '2026-11-02', nature: 'correction' },
		{ graine: 404, taille: 500, melange: { correct: 40, incorrect: 55, sansDate: 5 } })
	},
	{
		id: 'preuve-manquante', titre: 'Preuve historique manquante',
		resume: 'La règle a changé, mais personne ne sait quand : aucune réponse n’est corrigée d’office, tout part en revue humaine.',
		construire: () => cas('preuve-manquante', 'Plafond d’un cadeau offert à un client', '€', [
			{ page: 'Charte éthique', titre: 'Cadeaux', valeur: '80', citation: 'au plus 80 € par cadeau' },
			{ page: 'Mémo commercial', titre: 'Relations clients', valeur: '50', citation: 'au plus 50 € par cadeau' }
		], { valeur: '80', decideLe: '2026-08-20', nature: 'changement' },
		{ graine: 505, taille: 300, melange: { correct: 40, incorrect: 40, sansDate: 10, doublonDestinataire: 10 } })
	},
	{
		id: 'destinataires-doublons', titre: 'Destinataires multiples et doublons',
		resume: 'Les mêmes personnes ont reçu plusieurs fois la mauvaise valeur, et des reçus sont dupliqués : on corrige chaque personne une fois.',
		construire: () => cas('destinataires-doublons', 'Franchise de remboursement d’un téléphone cassé', '€', [
			{ page: 'Politique matériel', titre: 'Téléphones', valeur: '35', citation: 'franchise de 35 €' },
			{ page: 'Aide en ligne', titre: 'Casse', valeur: '25', citation: 'franchise de 25 €' }
		], { valeur: '35', decideLe: '2026-07-07', nature: 'correction' },
		{ graine: 606, taille: 800, melange: { correct: 30, incorrect: 30, doublonDestinataire: 25, repete: 15 } })
	}
]);

export type OptionsGeneriques = {
	/** The value a human decided; it must be stated by one of the fact's sources. */
	valeur: string;
	decideLe: string;
	par?: string;
	/** Defaults to 'changement' without dates: with no evidence of when the rule applied, old answers stay 'incertain'. */
	nature?: NatureResolution;
	effetLe?: string | null;
	valeurPrecedente?: string | null;
	graine?: number;
	taille?: number;
	melange?: Melange;
};

/** A scenario around any conflicting fact of any corpus. It never invents a date: missing ones stay null. */
export function scenarioGeneriqueDepuisFait(donnees: Pick<DonneesCerveau, 'faits' | 'sections'>, faitId: string, opts: OptionsGeneriques): ScenarioConstruit {
	const fait = donnees.faits.find((f) => f.id === faitId);
	if (!fait) throw new Error(`Fait inconnu : ${faitId}`);
	if (!enConflit(fait)) throw new Error(`Le fait ${faitId} n’est pas en conflit.`);
	const valeurs = new Set(fait.enonces.map((e) => e.valeur));
	if (!valeurs.has(opts.valeur)) throw new Error(`« ${opts.valeur} » n’est énoncé par aucune source de ${faitId}.`);
	if (!jourISO(opts.decideLe)) throw new Error(`Date de décision invalide : ${opts.decideLe}`);
	const nature = opts.nature ?? 'changement';
	const effetLe = opts.effetLe ?? null;
	const valeurPrecedente = opts.valeurPrecedente ?? null;
	if (effetLe !== null && !jourISO(effetLe)) throw new Error(`Date d’effet invalide : ${effetLe}`);
	if (nature === 'correction' && (effetLe !== null || valeurPrecedente !== null)) {
		throw new Error('Une correction n’a ni date d’effet ni valeur précédente.');
	}
	const ids = new Set(fait.enonces.map((e) => e.section));
	const historique = nature === 'changement' && effetLe !== null && valeurPrecedente !== null;
	return {
		donnees: { faits: [{ ...fait, enonces: fait.enonces.map((e) => ({ ...e })) }], sections: donnees.sections.filter((s) => ids.has(s.id)).map((s) => ({ ...s })) },
		resolution: {
			fait: fait.id, valeur: opts.valeur, par: opts.par ?? 'simulation', decideLe: opts.decideLe, nature,
			effetLe: nature === 'changement' ? effetLe : null, valeurPrecedente: nature === 'changement' ? valeurPrecedente : null,
			exceptions: [], version: 1
		},
		parametres: {
			graine: opts.graine ?? 1, taille: opts.taille ?? 1000,
			melange: opts.melange ?? { ...vide, correct: 40, incorrect: 40, historique: historique ? 10 : 0, sansDate: 5, doublonDestinataire: 10, repete: 5 }
		}
	};
}
