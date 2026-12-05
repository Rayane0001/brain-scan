import { jourISO } from './provenance.ts';
import type { Classement, RecuTrace, Resolution } from './types.ts';

export function preparerClassement(resolution: Resolution): (recu: RecuTrace) => Classement {
	const effet = jourISO(resolution.effetLe);
	const exceptions = new Set(resolution.exceptions.map((e) => JSON.stringify([e.destinataire, e.valeur])));
	return (recu) => {
		const jour = Object.hasOwn(recu, 'date') ? jourISO(recu.date) : null;
		if (!jour) return resolution.nature === 'changement' ? 'incertain' : 'invalide';
		if (exceptions.has(JSON.stringify([recu.destinataire, recu.valeur_donnee]))) return 'exception';
		if (resolution.nature === 'correction') return recu.valeur_donnee === resolution.valeur ? 'juste' : 'errone';
		if (!effet || !resolution.valeurPrecedente?.trim()) return 'incertain';
		if (jour >= effet) return recu.valeur_donnee === resolution.valeur ? 'juste' : 'errone';
		if (recu.valeur_donnee !== resolution.valeurPrecedente) return 'errone';
		return recu.valeur_donnee === resolution.valeur ? 'juste' : 'perime';
	};
}
