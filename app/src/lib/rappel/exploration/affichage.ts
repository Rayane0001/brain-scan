import {
	grouperRecus, progression, type Classement, type CleGroupe, type EtatCorrection, type EvenementChrono, type Incident,
	type RecuClasse, type Resolution
} from '@brainscan/moteur/rappel/index.ts';
import { CLASSEMENTS, type SourceRappel } from './source.ts';

// Display-only arithmetic on engine results. Nothing here classifies a receipt: classifications are read, never made.

const JOUR = 86_400_000;
const jour = (date: unknown): string | null =>
	typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date) && Number.isFinite(Date.parse(date.slice(0, 10))) ? date.slice(0, 10) : null;
const zeros = () => Object.fromEntries(CLASSEMENTS.map((c) => [c, 0])) as Record<Classement, number>;

/** The value that applied to this receipt, when the engine's verdict and the decision establish it; otherwise null. */
export function valeurApplicable({ recu, classement }: RecuClasse, r: Resolution): string | null {
	switch (classement) {
		case 'juste': return r.valeur;
		case 'exception': return recu.valeur_donnee;
		case 'perime': return r.valeurPrecedente;
		case 'incertain': case 'invalide': return null;
		case 'errone': case 'deja_corrige': {
			if (r.nature === 'correction') return r.valeur;
			const j = jour(recu.date);
			if (!j || !r.effetLe) return null;
			return j >= r.effetLe ? r.valeur : r.valeurPrecedente;
		}
	}
}

export function correctionDuRecu(incident: Incident, recuId: string): { id: string; etat: EtatCorrection } | null {
	for (const c of Object.values(incident.corrections)) {
		if (c.cible.type === 'personne' && c.cible.recus.includes(recuId)) return { id: c.id, etat: c.etat };
	}
	return null;
}

export type AvantApres = {
	decidee: string;
	unite: string;
	valeurs: { valeur: string; recus: number; destinataires: number; decidee: boolean }[];
	aCorriger: { recus: number; destinataires: number };
	preserves: { perime: number; exception: number; juste: number };
	dejaCorriges: number;
	incertains: number;
	pages: { total: number; faites: number };
	personnes: { total: number; faites: number };
};

export function avantApres(incident: Incident, donnees: SourceRappel['donnees']): AvantApres {
	const { impact, resolution } = incident;
	const parValeur = new Map<string, { recus: number; destinataires: Set<string> }>();
	for (const { recu } of impact.recus) {
		const v = parValeur.get(recu.valeur_donnee) ?? { recus: 0, destinataires: new Set<string>() };
		v.recus++;
		v.destinataires.add(recu.destinataire);
		parValeur.set(recu.valeur_donnee, v);
	}
	const c = impact.compteurs;
	const pages = { total: 0, faites: 0 };
	const personnesFaites = new Set<string>();
	for (const corr of Object.values(incident.corrections)) {
		if (corr.etat === 'obsolete') continue;
		if (corr.cible.type === 'page') {
			pages.total++;
			if (corr.etat === 'approuvee') pages.faites++;
		} else if (impact.destinataires.includes(corr.cible.destinataire) && corr.etat === 'envoyee_simulee') {
			personnesFaites.add(corr.cible.destinataire);
		}
	}
	return {
		decidee: resolution.valeur,
		unite: donnees.faits.find((f) => f.id === incident.fait)?.unite ?? '',
		valeurs: [...parValeur].map(([valeur, v]) => ({ valeur, recus: v.recus, destinataires: v.destinataires.size, decidee: valeur === resolution.valeur }))
			.sort((a, b) => b.recus - a.recus || (a.valeur < b.valeur ? -1 : 1)),
		aCorriger: { recus: c.errone, destinataires: impact.destinataires.length },
		preserves: { perime: c.perime, exception: c.exception, juste: c.juste },
		dejaCorriges: c.deja_corrige,
		incertains: c.incertain + c.invalide,
		pages, personnes: { total: impact.destinataires.length, faites: personnesFaites.size }
	};
}

export type Bande = { du: string; au: string; compteurs: Record<Classement, number>; total: number };
export type Repere = { genre: 'effet' | 'decision' | 'remediation'; date: string; libelle: string; position: number };
export type VueChronologie = {
	debut: string | null;
	fin: string | null;
	bandes: Bande[];
	max: number;
	sansDate: Record<Classement, number> & { total: number };
	reperes: Repere[];
	effetInconnu: boolean;
	sources: EvenementChrono[];
};

/** Bins dated answers into `n` equal periods; undated ones are counted apart, never placed. */
export function bandesChronologie(evenements: readonly EvenementChrono[], n: number): VueChronologie {
	if (!Number.isInteger(n) || n < 1) throw new Error(`Nombre de bandes invalide : ${n}`);
	const ms = (e: EvenementChrono) => (e.date && jour(e.date) ? Date.parse(jour(e.date) as string) : null);
	let min = Infinity;
	let max = -Infinity;
	for (const e of evenements) {
		const t = e.genre === 'source' ? null : ms(e);
		if (t !== null) { min = Math.min(min, t); max = Math.max(max, t); }
	}
	const sansDate = { ...zeros(), total: 0 };
	const sources = evenements.filter((e) => e.genre === 'source');
	const effetInconnu = evenements.some((e) => e.genre === 'effet' && e.date === null);
	if (min === Infinity) {
		for (const e of evenements) if (e.genre === 'reponse' && e.classement) { sansDate[e.classement]++; sansDate.total++; }
		return { debut: null, fin: null, bandes: [], max: 0, sansDate, reperes: [], effetInconnu, sources };
	}
	const etendue = max - min + JOUR;
	const largeur = etendue / n;
	const bandes: Bande[] = Array.from({ length: n }, (_, i) => ({
		du: new Date(min + i * largeur).toISOString().slice(0, 10),
		au: new Date(min + (i + 1) * largeur - 1).toISOString().slice(0, 10),
		compteurs: zeros(), total: 0
	}));
	const reperes: Repere[] = [];
	for (const e of evenements) {
		const t = e.genre === 'source' ? null : ms(e);
		if (e.genre === 'reponse') {
			if (!e.classement) continue;
			if (t === null) { sansDate[e.classement]++; sansDate.total++; continue; }
			const b = bandes[Math.min(n - 1, Math.floor((t - min) / largeur))];
			b.compteurs[e.classement]++;
			b.total++;
		} else if (t !== null && e.genre !== 'source') {
			reperes.push({ genre: e.genre, date: jour(e.date) as string, libelle: e.libelle, position: (t - min + JOUR / 2) / etendue });
		}
	}
	return {
		debut: new Date(min).toISOString().slice(0, 10), fin: new Date(max).toISOString().slice(0, 10),
		bandes, max: Math.max(0, ...bandes.map((b) => b.total)), sansDate, reperes, effetInconnu, sources
	};
}

export type Analyse = { par: CleGroupe | 'statut'; titre: string; lignes: { cle: string; libelle: string; total: number; destinataires: number | null }[] };
const ETATS: Record<EtatCorrection, string> = {
	a_rediger: 'À rédiger', proposee: 'À approuver', approuvee: 'Approuvées', envoyee_simulee: 'Envoyées (simulation)',
	rejetee: 'Rejetées', revue_manuelle: 'En revue manuelle', obsolete: 'Obsolètes'
};

export function analyses(incident: Incident, donnees: SourceRappel['donnees'], libelleClassement: (c: Classement) => string): Analyse[] {
	const sections = new Map(donnees.sections.map((s) => [s.id, `${s.page} · ${s.titre}`]));
	const faits = new Map(donnees.faits.map((f) => [f.id, f.sujet]));
	const groupe = (par: CleGroupe, titre: string, libelle: (cle: string) => string): Analyse => ({
		par, titre, lignes: grouperRecus(incident.impact.recus, par).map((g) => ({ ...g, libelle: libelle(g.cle) }))
	});
	const etats = progression(incident);
	return [
		groupe('classement', 'Par verdict', (c) => libelleClassement(c as Classement)),
		groupe('section', 'Par source', (s) => sections.get(s) ?? `Source inconnue (${s})`),
		groupe('via', 'Par assistant', (v) => v),
		groupe('fait', 'Par fait', (f) => faits.get(f) ?? f),
		groupe('mois', 'Par mois', (m) => m),
		{
			par: 'statut', titre: 'Par statut de correction',
			lignes: (Object.keys(ETATS) as EtatCorrection[]).filter((e) => etats[e] > 0)
				.map((e) => ({ cle: e, libelle: ETATS[e], total: etats[e], destinataires: null }))
		}
	];
}
