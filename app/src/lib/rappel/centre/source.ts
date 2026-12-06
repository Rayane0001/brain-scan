import type { Session } from '#lib/panneau/session.svelte.ts';
import type { SourceRappel } from '#lib/rappel/exploration/source.ts';

export function sourceSession(session: Session): SourceRappel {
	return {
		genre: 'session',
		libelle: session.donnees.source?.nom ?? 'Nordia',
		donnees: { faits: session.faits, sections: session.donnees.sections, liens: session.liens, noeuds: session.noeuds },
		recus: session.recus,
		registre: session.registre
	};
}
