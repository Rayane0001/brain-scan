import { getContext, setContext } from 'svelte';
import type { Session } from './session.svelte.ts';

// One session per corpus, created by `/scan/+layout.svelte` and read by every page under `/scan`:
// Brain Scan and the Rappel Control Center see the same state, and navigating between them keeps it.
const CLE = Symbol('session');

export const fournirSession = (session: Session) => setContext(CLE, session);

export function lireSession(): Session {
	const session = getContext<Session | undefined>(CLE);
	if (!session) throw new Error('Aucune session : cette page doit être sous /scan, dont le layout crée la session');
	return session;
}

/**
 * What a read-only consumer (the Control Center) may read. It changes state only through the session's existing actions.
 * `incidents`: every version, from the registry; `incidentsActifs`: one per fact still decided with its value.
 */
export type LectureRappel = Pick<
	Session,
	| 'donnees' | 'faits' | 'recus' | 'journal' | 'registre' | 'incidents' | 'incidentsActifs' | 'incident' | 'progression'
	| 'aConfirmer' | 'compteurs' | 'etats' | 'modele'
>;
