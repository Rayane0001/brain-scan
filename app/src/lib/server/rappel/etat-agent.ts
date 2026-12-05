import { z } from 'zod';
import type { EtatRappelAgent } from '@brainscan/moteur/rappel/index.ts';

// Bounded Rappel snapshot for the existing agent. Pseudonyms only; no conversation; no question text.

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
		destinataire: z.string().max(256),
		valeur: z.string().max(1024),
		motif: z.string().max(500)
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
		version: z.number().int().positive().max(10_000),
		decision: z.string().max(100).optional()
	})
	.strict();

const correction = z
	.object({
		etat: etats,
		cible: z.enum(['page', 'personne']),
		section: z.string().max(256).optional(),
		destinataire: z.string().max(256).optional()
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
		destinataire: z.string().max(256),
		date: z.string().max(40),
		via: z.string().max(256),
		origine: z.enum(['session', 'synthetique', 'importe']),
		commit: z.string().max(256).nullable()
	})
	.strict();

/** Optional body field `rappel`: incidents + de-identified receipts the tools may read. */
export const schemaRappelAgent = z
	.object({
		incidents: z.array(incident).max(50),
		recus: z.array(recu).max(2_000)
	})
	.strict();

export type CorpsRappelAgent = z.infer<typeof schemaRappelAgent>;

export function lireRappelAgent(brut: unknown): EtatRappelAgent | null {
	if (brut === undefined || brut === null) return null;
	const lu = schemaRappelAgent.safeParse(brut);
	if (!lu.success) {
		const chemin = lu.error.issues[0]?.path.join('.') || '?';
		throw new Error(`État Rappel illisible : ${chemin}`);
	}
	return lu.data;
}
