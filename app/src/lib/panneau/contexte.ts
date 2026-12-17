import { getContext, setContext } from 'svelte';
import type { Session } from './session.svelte.ts';

// One session per corpus, created by `/scan/+layout.svelte` and read by the page under it.
const CLE = Symbol('session');

export const fournirSession = (session: Session) => setContext(CLE, session);

export function lireSession(): Session {
	const session = getContext<Session | undefined>(CLE);
	if (!session) throw new Error('Aucune session : cette page doit être sous /scan, dont le layout crée la session');
	return session;
}

