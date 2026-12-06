import { repondre, verifier } from '../moteur.ts';
import type { DonneesCerveau, Fait, Reponse, Section } from '../types.ts';
import { analyserImpact } from './impact.ts';
import { creerRecu, indexerRecus, jourISO } from './provenance.ts';
import type { InstantaneReponses, Resolution, ResultatVerification } from './types.ts';

function decrire(reponse: Reponse): string {
	return 'refus' in reponse ? 'Refus pour conflit' :
		`${[reponse.valeur, reponse.unite].filter(Boolean).join(' ')} · ${reponse.source.page} · ${reponse.source.titre} · version ${reponse.source.commit}`;
}

export function instantaneReponses(faits: Fait[], sections: Section[]): InstantaneReponses {
	return new Map(faits.map((fait) => {
		const reponse = repondre(fait, sections);
		return [fait.id, 'refus' in reponse
			? { ...reponse, enonces: reponse.enonces.map((e) => ({ ...e })) }
			: { ...reponse, source: { ...reponse.source } }];
	}));
}

function dateEssai(resolution: Resolution): string {
	const decision = jourISO(resolution.decideLe);
	if (!decision) throw new Error('Date de décision invalide.');
	const effet = resolution.nature === 'changement' ? jourISO(resolution.effetLe) : null;
	const dernierJour = effet && effet > decision ? effet : decision;
	const date = new Date(Date.parse(dernierJour) + 86_400_000).toISOString().slice(0, 10);
	if (!jourISO(date)) throw new Error('Aucune date de vérification possible après la décision.');
	return date;
}

export function verifierApresResolution(
	donnees: Pick<DonneesCerveau, 'faits' | 'sections'>,
	faits: Fait[],
	resolution: Resolution,
	avant: InstantaneReponses
): ResultatVerification[] {
	const { sections } = donnees;
	const apres = new Map(faits.map((f) => [f.id, f]));
	const initial = donnees.faits.find((f) => f.id === resolution.fait);
	const decide = apres.get(resolution.fait);
	const enonce = initial?.enonces.find((e) => e.valeur === resolution.valeur &&
		sections.some((s) => s.id === e.section && verifier(e, s)));
	const source = enonce && sections.find((s) => s.id === enonce.section);
	const attenduDecision = source && initial ? decrire({ valeur: resolution.valeur, unite: initial.unite, source }) :
		`${resolution.valeur} · source attestée`;
	const resultats: ResultatVerification[] = [];
	const noter = (nom: string, attendu: string, explication: string, observer: () => { obtenu: string; ok: boolean }) => {
		try {
			resultats.push({ nom, attendu, explication, ...observer() });
		} catch (erreur) {
			resultats.push({ nom, attendu, ok: false, obtenu: erreur instanceof Error ? erreur.message : String(erreur), explication });
		}
	};

	noter('Réponse au fait décidé', attenduDecision, 'La réponse doit reprendre la valeur décidée et sa source attestée.', () => {
		if (!decide) throw new Error('Fait décidé absent.');
		const reponse = repondre(decide, sections);
		const obtenu = decrire(reponse);
		const ok = !!source && !!initial && 'valeur' in reponse && reponse.valeur === resolution.valeur &&
			reponse.unite === initial.unite && reponse.source.id === source.id && reponse.source.commit === source.commit;
		return { obtenu, ok };
	});

	for (const id of new Set([...donnees.faits.map((f) => f.id), ...avant.keys(), ...apres.keys()])) {
		if (id === resolution.fait) continue;
		const reference = avant.get(id);
		const attendu = reference ? decrire(reference) : 'Réponse dans l’instantané';
		noter(id, attendu, 'La réponse au fait indépendant doit rester identique à l’instantané.', () => {
			const fait = apres.get(id);
			if (!fait) throw new Error('Fait indépendant absent.');
			const reponse = repondre(fait, sections);
			const obtenu = decrire(reponse);
			const ok = !!reference && ('refus' in reference
				? 'refus' in reponse && reponse.refus === reference.refus
				: 'valeur' in reponse && reponse.valeur === reference.valeur && reponse.unite === reference.unite &&
					reponse.source.id === reference.source.id && reponse.source.commit === reference.source.commit);
			return { obtenu, ok };
		});
	}

	noter('Reçu après la décision', 'juste', 'Un nouveau reçu après la décision et sa prise d’effet doit être classé juste.', () => {
		if (!decide) throw new Error('Fait décidé absent.');
		const recu = creerRecu({
			question: decide.sujet, fait: decide, reponse: repondre(decide, sections),
			destinataire: 'verification', via: 'verification', origine: 'synthetique', date: dateEssai(resolution)
		}, [], sections);
		if (!recu) return { obtenu: 'Refus sans reçu', ok: false };
		const impact = analyserImpact({ faits, sections }, resolution, indexerRecus([recu]), new Set());
		const obtenu = impact.recus[0]?.classement ?? 'Reçu absent de l’impact';
		return { obtenu, ok: obtenu === 'juste' };
	});

	return resultats;
}
