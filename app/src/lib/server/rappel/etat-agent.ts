import { z } from 'zod';
import {
	estPseudonymeDestinataire,
	normaliserEtatRappelAgent,
	type EtatRappelAgent
} from '@brainscan/moteur/rappel/index.ts';

// Bounded Rappel snapshot for the existing agent. Recipients are canonicalised to Dn before tools run.

const id = z.string().min(1).max(100);
const etats = z.enum([
	'a_rediger',
	'proposee',
	'approuvee',
	'envoyee_simulee',
	'rejetee',
	'revue_manuelle',
	'obsolete'
]);

const exception = z
	.object({
		destinataire: z.string().min(1).max(256),
		valeur: z.string().max(1024)
	})
	.strict();

const resolution = z
	.object({
		fait: id,
		valeur: z.string().max(1024),
		decideLe: z.string().max(40),
		nature: z.enum(['correction', 'changement']),
		effetLe: z.string().max(40).nullable(),
		valeurPrecedente: z.string().max(1024).nullable(),
		exceptions: z.array(exception).max(50),
		version: z.number().int().positive().max(10_000)
	})
	.strict();

const correction = z
	.object({
		etat: etats,
		cible: z.enum(['page', 'personne']),
		section: z.string().max(256).optional(),
		destinataire: z.string().min(1).max(256).optional()
	})
	.strict();

const incident = z
	.object({
		id,
		fait: id,
		version: z.number().int().positive().max(10_000),
		statut: z.enum(['ouvert', 'clos']),
		resolution,
		corrections: z.array(correction).max(200)
	})
	.strict();

const recu = z
	.object({
		id: z.string().min(1).max(512),
		fait: id,
		valeur_donnee: z.string().max(1024),
		section: z.string().max(256),
		destinataire: z.string().min(1).max(256),
		date: z.string().max(40),
		via: z.string().max(256),
		origine: z.enum(['session', 'synthetique', 'importe']),
		commit: z.string().max(256).nullable()
	})
	.strict();

/** Optional body field `rappel`: incidents + receipts; recipients are normalised to Dn before tools. */
export const schemaRappelAgent = z
	.object({
		incidents: z.array(incident).max(50),
		recus: z.array(recu).max(2_000)
	})
	.strict();

export type CorpsRappelAgent = z.infer<typeof schemaRappelAgent>;

function assertPseudonymes(etat: EtatRappelAgent) {
	const verifier = (s: string, ou: string) => {
		if (!estPseudonymeDestinataire(s)) throw new Error(`État Rappel illisible : ${ou}`);
	};
	for (const [i, incident] of etat.incidents.entries()) {
		for (const [j, e] of incident.resolution.exceptions.entries()) verifier(e.destinataire, `incidents.${i}.resolution.exceptions.${j}.destinataire`);
		for (const [j, c] of incident.corrections.entries()) {
			if (c.cible === 'personne') verifier(c.destinataire ?? '', `incidents.${i}.corrections.${j}.destinataire`);
		}
	}
	for (const [i, r] of etat.recus.entries()) verifier(r.destinataire, `recus.${i}.destinataire`);
}

/** Parse, canonicalise recipients to Dn, then require every destinataire is a valid pseudonym. */
export function lireRappelAgent(brut: unknown): EtatRappelAgent | null {
	if (brut === undefined || brut === null) return null;
	const lu = schemaRappelAgent.safeParse(brut);
	if (!lu.success) {
		const chemin = lu.error.issues[0]?.path.join('.') || '?';
		throw new Error(`État Rappel illisible : ${chemin}`);
	}
	try {
		const normalise = normaliserEtatRappelAgent(lu.data);
		assertPseudonymes(normalise);
		return normalise;
	} catch (e) {
		throw new Error(e instanceof Error ? e.message : 'État Rappel illisible.');
	}
}
