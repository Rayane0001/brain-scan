import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import type { Classement, EtatCorrection, Incident, NatureResolution } from '../types.ts';
import { progression } from '../workflow.ts';
import { nombresDe } from './controles.ts';

/** A receipt class as a reader names it: the labels of the evidence shown in the report. */
const CLASSES: Record<Classement, string> = {
	errone: 'erroné', perime: 'périmé', exception: 'sous exception', incertain: 'incertain',
	juste: 'juste', deja_corrige: 'déjà corrigé', invalide: 'invalide'
};

export type NaturePreuve = 'fait' | 'section' | 'groupe' | 'assistant' | 'recu' | 'dependance';
/** `ref` is 'fait:<id>' | 'section:<id>' | 'groupe:<classement>' | 'assistant:<via>' | 'recu:<id>' | 'dependance:<noeud>'. */
export type Preuve = { ref: string; libelle: string; nature: NaturePreuve };

export type ContexteRapport = {
	fait: { ref: string; sujet: string; unite: string };
	decision: { valeur: string; autresValeurs: string[]; nature: NatureResolution; effetLe: string | null; version: number };
	sources: { ref: string; page: string; titre: string; valeur: string; decidee: boolean; connue: boolean }[];
	compteurs: Record<Classement, number> & { doublons: number };
	totaux: { recus: number; destinataires: number; pagesACorriger: number };
	groupes: { ref: string; classement: Classement; total: number }[];
	assistants: { ref: string; via: string; total: number; parClassement: Partial<Record<Classement, number>> }[];
	recus: { ref: string; classement: Classement; date: string | null; via: string }[];
	dependances: { ref: string; libelle: string; confirmee: boolean }[];
	remediation: Partial<Record<EtatCorrection, number>>;
	refs: Preuve[];
	/** Every number token a report may write; anything else is invented. */
	nombresAutorises: string[];
};

type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'> & Partial<Pick<DonneesCerveau, 'liens' | 'noeuds'>>;
type Remediation = Partial<Record<EtatCorrection, number>>;

/** Receipts named individually: the ones a human must look at, capped so the context stays small at 100k receipts. */
const RECUS_NOMMES = 12;
const PRIORITE: Classement[] = ['incertain', 'invalide', 'errone'];

export function contexteRapport(
	incident: Incident, donnees: Corpus, options: { remediation?: Remediation } = {}
): ContexteRapport {
	const { resolution, impact } = incident;
	const fait = donnees.faits.find((f) => f.id === incident.fait);
	if (!fait || resolution.fait !== fait.id || impact.fait !== fait.id) throw new Error('Incident sans fait correspondant.');
	const sectionsParId = new Map(donnees.sections.map((s) => [s.id, s]));

	const sources = [...new Map(fait.enonces.map((e) => [`${e.section}\u0000${e.valeur}`, e])).values()].map((e) => {
		const s = sectionsParId.get(e.section);
		return {
			ref: `section:${e.section}`, page: s?.page ?? 'Section inconnue', titre: s?.titre ?? e.section, valeur: e.valeur,
			decidee: e.valeur === resolution.valeur, connue: !!s
		};
	});
	const classements = Object.keys(impact.compteurs).filter((c): c is Classement => c !== 'doublons');
	const groupes = classements.filter((c) => impact.compteurs[c] > 0)
		.map((classement) => ({ ref: `groupe:${classement}`, classement, total: impact.compteurs[classement] }));

	const parVia = new Map<string, Partial<Record<Classement, number>>>();
	const nommes: ContexteRapport['recus'] = [];
	for (const priorite of PRIORITE) {
		for (const { recu, classement } of impact.recus) {
			if (classement === priorite && nommes.length < RECUS_NOMMES) {
				nommes.push({ ref: `recu:${recu.id}`, classement, date: typeof recu.date === 'string' ? recu.date.slice(0, 10) || null : null, via: String(recu.via) });
			}
		}
	}
	for (const { recu, classement } of impact.recus) {
		const compte = parVia.get(String(recu.via)) ?? {};
		compte[classement] = (compte[classement] ?? 0) + 1;
		parVia.set(String(recu.via), compte);
	}
	const assistants = [...parVia].map(([via, parClassement]) => ({
		ref: `assistant:${via}`, via, parClassement, total: Object.values(parClassement).reduce((a, b) => a + (b ?? 0), 0)
	}));

	const libelles = new Map((donnees.noeuds ?? []).map((n) => [n.id, n.libelle]));
	const dependances = [...new Map((donnees.liens ?? [])
		.filter((l) => l.type === 'depend' && (l.source === fait.id || l.cible === fait.id))
		.map((l) => {
			const autre = l.source === fait.id ? l.cible : l.source;
			return [autre, { ref: `dependance:${autre}`, libelle: libelles.get(autre) ?? autre, confirmee: l.valide }] as const;
		})).values()];

	const remediation = options.remediation
		? Object.fromEntries(Object.entries(options.remediation).filter(([, n]) => n > 0))
		: Object.fromEntries(Object.entries(progression(incident)).filter(([, n]) => n > 0));
	const refs: Preuve[] = [
		{ ref: `fait:${fait.id}`, libelle: fait.sujet, nature: 'fait' },
		...[...new Map(sources.map((s) => [s.ref, s])).values()].map((s) => ({ ref: s.ref, libelle: `${s.page} · ${s.titre}`, nature: 'section' as const })),
		...groupes.map((g) => ({ ref: g.ref, libelle: `Reçus classés « ${CLASSES[g.classement]} »`, nature: 'groupe' as const })),
		...assistants.map((a) => ({ ref: a.ref, libelle: `Assistant ${a.via}`, nature: 'assistant' as const })),
		...nommes.map((r) => ({ ref: r.ref, libelle: `Reçu ${CLASSES[r.classement]} · ${r.date ?? 'date inconnue'} · ${r.via}`, nature: 'recu' as const })),
		...dependances.map((d) => ({ ref: d.ref, libelle: d.libelle, nature: 'dependance' as const }))
	];
	const contexte: Omit<ContexteRapport, 'nombresAutorises'> = {
		fait: { ref: `fait:${fait.id}`, sujet: fait.sujet, unite: fait.unite },
		decision: {
			valeur: resolution.valeur, autresValeurs: [...new Set(fait.enonces.map((e) => e.valeur))].filter((v) => v !== resolution.valeur),
			nature: resolution.nature, effetLe: resolution.effetLe, version: resolution.version
		},
		sources, compteurs: { ...impact.compteurs },
		totaux: { recus: impact.recus.length, destinataires: impact.destinataires.length, pagesACorriger: impact.pages.length },
		groupes, assistants, recus: nommes, dependances, remediation, refs
	};
	return { ...contexte, nombresAutorises: nombresDe(JSON.stringify(contexte), ...[sources, sources.filter((s) => s.decidee), sources.filter((s) => !s.decidee)].map((s) => String(s.length))) };
}

export const preuvesIncident = (incident: Incident, donnees: Corpus): Preuve[] => contexteRapport(incident, donnees).refs;
