import { enConflit, memeValeur } from './moteur.ts';
import { rechercher, suggerer } from './recherche.ts';
import { DES_DOCUMENTS, type DonneesCerveau, type TypeNoeud } from './types.ts';

// What an AI agent may read and propose on a brain (the kgkit loop: search, inspect, neighbours, trends).
// It never changes anything: every proposal is checked here, shown to a human, and applied by them in one click.

export type Etat = Pick<DonneesCerveau, 'noeuds' | 'liens' | 'faits' | 'sections'>;
export const TYPES_AJOUTABLES = ['equipe', 'outil', 'processus', 'role', 'marche', 'produit'] as const satisfies TypeNoeud[];

export type Proposition = { raison: string } & (
	| { type: 'ajout'; genre: (typeof TYPES_AJOUTABLES)[number]; libelle: string; liens: string[] }
	| { type: 'lien'; source: string; cible: string }
	| { type: 'suppression'; noeud: string }
	| { type: 'retrait'; source: string; cible: string }
	| { type: 'choix'; fait: string; valeur: string }
);

/** The link between two nodes, whichever way it was drawn. */
export const lienEntre = (etat: Pick<Etat, 'liens'>, a: string, b: string) =>
	etat.liens.find((l) => (l.source === a && l.cible === b) || (l.source === b && l.cible === a));
const valeurs = (etat: Etat, fait: string) => [...new Set(etat.faits.find((f) => f.id === fait)?.enonces.map((e) => e.valeur))];

/** The value as the pages state it, for one a model wrote its own way (« 100 USD » for « 100 », the unit kept apart); unchanged if no page states it. */
export function valeurEnoncee(etat: Etat, fait: string, valeur: string): string {
	const unite = etat.faits.find((f) => f.id === fait)?.unite.trim().toLowerCase();
	const nue = memeValeur(unite && valeur.trim().toLowerCase().endsWith(unite) ? valeur.trim().slice(0, -unite.length) : valeur).trim();
	return valeurs(etat, fait).find((v) => memeValeur(v) === nue || memeValeur(v) === memeValeur(valeur)) ?? valeur;
}

export function chercher(etat: Etat, texte: string) {
	return { faits: rechercher(texte, etat).faits.slice(0, 8), noeuds: suggerer(texte, etat, 8) };
}

export function inspecter(etat: Etat, id: string) {
	const noeud = etat.noeuds.find((n) => n.id === id);
	const fait = etat.faits.find((f) => f.id === id);
	if (!noeud && !fait) throw new Error(`Identifiant inconnu : ${id}`);
	return {
		noeud,
		fait: fait && {
			...fait,
			en_conflit: enConflit(fait),
			enonces: fait.enonces.map((e) => {
				const s = etat.sections.find((x) => x.id === e.section);
				return { ...e, page: s?.page, date: s?.date };
			})
		}
	};
}

export function voisins(etat: Etat, id: string) {
	if (!etat.noeuds.some((n) => n.id === id)) throw new Error(`Nœud inconnu : ${id}`);
	return etat.liens
		.filter((l) => l.source === id || l.cible === id)
		.map((l) => {
			const autre = l.source === id ? l.cible : l.source;
			const n = etat.noeuds.find((x) => x.id === autre);
			return { id: autre, libelle: n?.libelle, type: n?.type, lien: l.type, valide: l.valide };
		});
}

/** The shape of the brain: conflicts per domain, the most linked nodes, hand-made nodes left without any link. */
export function tendances(etat: Etat) {
	const degre = new Map<string, number>();
	for (const l of etat.liens) for (const id of [l.source, l.cible]) degre.set(id, (degre.get(id) ?? 0) + 1);
	const domaine = new Map(etat.noeuds.map((n) => [n.id, n.domaine]));
	const conflits: Record<string, string[]> = {};
	for (const f of etat.faits.filter(enConflit)) (conflits[domaine.get(f.id) ?? 'autre'] ??= []).push(f.id);
	const libre = etat.noeuds.filter((n) => !DES_DOCUMENTS.includes(n.type));
	return {
		noeuds: etat.noeuds.length,
		liens: etat.liens.length,
		conflits_par_domaine: conflits,
		plus_relies: [...degre].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ id, liens: n })),
		isoles: libre.filter((n) => !degre.has(n.id)).map((n) => n.id)
	};
}

/**
 * The whole brain in a few lines, given to the agent up front: on a small brain it proposes in one or two calls instead of
 * exploring blind. Null past `max` nodes, where it must explore with its tools.
 */
export function carte(etat: Etat, max = 400): string | null {
	if (etat.noeuds.length > max) return null;
	const page = (id: string) => {
		const s = etat.sections.find((x) => x.id === id);
		return s ? `${s.page}${s.date ? ` (modifiée le ${s.date})` : ''}` : id;
	};
	return [
		'Nœuds (identifiant · type · libellé) :',
		...etat.noeuds.filter((n) => n.type !== 'fait').map((n) => `${n.id} · ${n.type} · ${n.libelle}`),
		'Faits (identifiant · sujet · ce que dit chaque page, avec sa citation) :',
		...etat.faits.map(
			(f) =>
				`${f.id} · ${f.sujet} · ${f.enonces.map((e) => `${page(e.section)} : ${`${e.valeur} ${f.unite}`.trim()} (« ${e.citation} »)`).join(' ; ')}` +
				(f.verite !== null ? ` · tranché : ${f.verite}` : enConflit(f) ? ' · EN CONFLIT' : '')
		),
		'Liens (source → cible · type) :',
		...etat.liens.map((l) => `${l.source} → ${l.cible} · ${l.type}${l.valide ? '' : ' (proposé)'}`)
	].join('\n');
}

/** Why this proposal cannot apply to this state, or null. Checked by the server for the model, and again by the browser before applying. */
export function refus(etat: Etat, p: Proposition): string | null {
	const existe = (id: string) => etat.noeuds.some((n) => n.id === id);
	if (!p.raison.trim()) return 'Une proposition donne sa raison.';
	switch (p.type) {
		case 'ajout': {
			if (!p.libelle.trim()) return 'Un nœud a besoin d’un libellé.';
			if (etat.noeuds.some((n) => n.libelle.toLowerCase() === p.libelle.trim().toLowerCase())) return `« ${p.libelle} » existe déjà.`;
			const inconnu = p.liens.find((id) => !existe(id));
			return inconnu ? `Nœud inconnu : ${inconnu}` : null;
		}
		case 'lien': {
			if (!existe(p.source) || !existe(p.cible)) return `Nœud inconnu : ${existe(p.source) ? p.cible : p.source}`;
			if (p.source === p.cible) return 'Un nœud ne se relie pas à lui-même.';
			return lienEntre(etat, p.source, p.cible) ? 'Ces deux nœuds sont déjà reliés.' : null;
		}
		case 'suppression': {
			const n = etat.noeuds.find((x) => x.id === p.noeud);
			if (!n) return `Nœud inconnu : ${p.noeud}`;
			return DES_DOCUMENTS.includes(n.type) ? 'Une page ou un fait vient des documents : il change en les réimportant.' : null;
		}
		case 'retrait': {
			const l = lienEntre(etat, p.source, p.cible);
			if (!l) return 'Ces deux nœuds ne sont pas reliés.';
			return l.type === 'enonce' ? 'Ce lien vient des documents : il change en les réimportant.' : null;
		}
		case 'choix': {
			const fait = etat.faits.find((f) => f.id === p.fait);
			if (!fait) return `Fait inconnu : ${p.fait}`;
			if (!enConflit(fait)) return 'Ce fait n’est pas en conflit.';
			return valeurs(etat, p.fait).includes(p.valeur) ? null : `Aucune page n’énonce « ${p.valeur} » pour ce fait.`;
		}
	}
}
