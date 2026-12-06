import { contexteCorrection, rendre, secours, validerProposition } from '@brainscan/moteur/rappel/index.ts';
import type { Incident, PropositionCorrection } from '@brainscan/moteur/rappel/index.ts';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import { endpointCorrection } from '#lib/rappel/correction-url.ts';

const messageErreur = (erreur: unknown) => erreur instanceof Error ? erreur.message : String(erreur);

type Brouillon = { proposition: PropositionCorrection; raison: string | null };
type ReponseBrouillon = {
	mode: PropositionCorrection['mode'];
	proposition: Omit<PropositionCorrection, 'mode'>;
	validation: { ok: boolean; raisons: string[] };
	erreur: { type: string; message: string } | null;
};

export async function redigerPersonne(
	incident: Incident,
	donnees: DonneesCerveau,
	corpus = 'nordia'
): Promise<Brouillon> {
	const cible = 'personne';
	const { fait, valeur, nature, effetLe } = incident.resolution;
	const contexte = contexteCorrection(incident.impact, incident.resolution, cible, donnees, globalThis.location?.origin);
	let raison = 'Aucun fournisseur IA configuré.';
	try {
		if (typeof window === 'undefined') throw new Error(raison);
		// Session corpus wins over the URL (same helper Lab IA uses for ?corpus=).
		const reponse = await fetch(endpointCorrection(`?${new URLSearchParams({ corpus })}`), {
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
