import type { GenreNoeudImpact, GrapheImpact, Incident, LienImpact, NatureLien, NoeudImpact } from '@brainscan/moteur/rappel/index.ts';
import type { SourceRappel } from './source.ts';

// Layout and evidence for the impact graph. The edges are grapheImpact's: this file only places them.

const COLONNES: Record<GenreNoeudImpact, number> = {
	noeud_cerveau: 0, fait: 1, section: 2, assistant: 3, groupe_recus: 4, destinataire: 5, groupe_destinataires: 5
};
export const NATURES: Record<NatureLien, { libelle: string; trait: string }> = {
	provenance_verifiee: { libelle: 'Provenance vérifiée', trait: '' },
	dependance_confirmee: { libelle: 'Dépendance confirmée', trait: '' },
	dependance_potentielle: { libelle: 'Dépendance potentielle', trait: '6 5' },
	hypothese_ia: { libelle: 'Hypothèse de l’IA', trait: '2 4' }
};
export type NoeudPlace = NoeudImpact & { x: number; y: number };
export type LienPlace = LienImpact & { d: string };
/** `x` is a card's left edge and `y` its middle; `carte` is the width every card shares. */
export type Disposition = { largeur: number; hauteur: number; carte: number; colonnes: { x: number; titre: string }[]; noeuds: NoeudPlace[]; liens: LienPlace[] };

// One word above each column: the graph reads left to right without a legend for the nodes.
const TITRES = ['Liés', 'Fait décidé', 'Pages', 'Assistants', 'Réponses', 'Personnes'];
const LIGNE = 50;
const MARGE = 20;
const ENTETE = 30;
// The room kept between two columns for the links, so a link never runs under a name.
const ECART = 48;
export const LARGEUR_MOBILE = 760;
export type ModeGraphe = 'graphe' | 'liste';

export function modePourLargeur(largeur: number, actuel: ModeGraphe, choisiManuellement: boolean): ModeGraphe {
	return choisiManuellement ? actuel : largeur <= LARGEUR_MOBILE ? 'liste' : 'graphe';
}

export function disposer(g: GrapheImpact, largeur = 1200): Disposition {
	const utilisees = [...new Set(g.noeuds.map((n) => COLONNES[n.genre]))].sort((a, b) => a - b);
	const parColonne = new Map(utilisees.map((rang) => [
		rang,
		g.noeuds.filter((n) => COLONNES[n.genre] === rang).map((n) => n.id)
	]));
	const parId = new Map(g.noeuds.map((n) => [n.id, n]));
	const versSuivants = new Map(g.noeuds.map((n) => [n.id, new Set<string>()]));
	const depuisPrecedents = new Map(g.noeuds.map((n) => [n.id, new Set<string>()]));
	for (const l of g.liens) {
		const a = parId.get(l.source);
		const b = parId.get(l.cible);
		if (!a || !b) continue;
		const rangA = COLONNES[a.genre];
		const rangB = COLONNES[b.genre];
		if (rangB === rangA + 1) {
			versSuivants.get(a.id)?.add(b.id);
			depuisPrecedents.get(b.id)?.add(a.id);
		} else if (rangA === rangB + 1) {
			versSuivants.get(b.id)?.add(a.id);
			depuisPrecedents.get(a.id)?.add(b.id);
		}
	}

	const positions = () => new Map([...parColonne.values()].flatMap((ids) => ids.map((id, i) => [id, i] as const)));
	const ordonner = (rang: number, voisins: Map<string, Set<string>>) => {
		const ids = parColonne.get(rang);
		if (!ids) return;
		const ordreActuel = new Map(ids.map((id, i) => [id, i]));
		const place = positions();
		ids.sort((a, b) => {
			const moyenne = (id: string) => {
				const proches = [...(voisins.get(id) ?? [])].map((x) => place.get(x)).filter((x): x is number => x !== undefined);
				return proches.length ? proches.reduce((s, x) => s + x, 0) / proches.length : ordreActuel.get(id) ?? 0;
			};
			return moyenne(a) - moyenne(b) || (ordreActuel.get(a) ?? 0) - (ordreActuel.get(b) ?? 0);
		});
	};
	for (let passe = 0; passe < 4; passe++) {
		for (let i = 1; i < utilisees.length; i++) ordonner(utilisees[i], depuisPrecedents);
		for (let i = utilisees.length - 2; i >= 0; i--) ordonner(utilisees[i], versSuivants);
	}

	const colonnes = utilisees.map((rang) => (parColonne.get(rang) ?? []).map((id) => parId.get(id) as NoeudImpact));
	const nb = utilisees.length;
	const carte = Math.min(230, Math.floor((largeur - 2 * MARGE - (nb - 1) * ECART) / nb));
	const hauteur = Math.max(1, ...colonnes.map((c) => c.length)) * LIGNE + ENTETE + 2 * MARGE;
	const pas = nb > 1 ? (largeur - 2 * MARGE - carte) / (nb - 1) : 0;
	const xs = utilisees.map((_, i) => (nb > 1 ? MARGE + i * pas : (largeur - carte) / 2));
	const places = new Map<string, NoeudPlace>();
	colonnes.forEach((noeuds, i) => {
		// Each column is centred vertically, so a short column does not hug the top edge.
		const haut = ENTETE + (hauteur - ENTETE - noeuds.length * LIGNE) / 2 + LIGNE / 2;
		noeuds.forEach((n, j) => places.set(n.id, { ...n, x: xs[i], y: haut + j * LIGNE }));
	});
	const liens = g.liens.map((l) => {
		const [a, b] = [places.get(l.source), places.get(l.cible)];
		if (!a || !b) throw new Error(`Lien vers un nœud absent : ${l.source} → ${l.cible}`);
		// A link leaves a card by its right edge and enters the next by its left edge: it never crosses a name.
		const [gauche, droite] = a.x <= b.x ? [a, b] : [b, a];
		const x1 = gauche.x + carte;
		const x2 = gauche.x === droite.x ? x1 : droite.x;
		const mx = gauche.x === droite.x ? x1 + ECART / 2 : (x1 + x2) / 2;
		return { ...l, d: `M${x1},${gauche.y} C${mx},${gauche.y} ${mx},${droite.y} ${x2},${droite.y}` };
	});
	return { largeur, hauteur, carte, colonnes: utilisees.map((rang, i) => ({ x: xs[i], titre: TITRES[rang] })), noeuds: [...places.values()], liens };
}

export type Preuve = { titre: string; genre: string; lignes: [string, string][]; citations: { texte: string; source: string }[] };

/** What a node rests on, read from the impact and the corpus; nothing is inferred. */
export function preuveNoeud(n: NoeudImpact, incident: Incident, donnees: SourceRappel['donnees']): Preuve {
	const { impact, resolution } = incident;
	const brut = n.id.slice(n.id.indexOf(':') + 1);
	const fait = donnees.faits.find((f) => f.id === incident.fait);
	switch (n.genre) {
		case 'fait': {
			const f = donnees.faits.find((x) => x.id === brut);
			return {
				titre: f?.sujet ?? brut, genre: 'Fait',
				lignes: [['Valeur décidée', `${resolution.valeur} ${f?.unite ?? ''}`.trim()], ['Nature', resolution.nature === 'correction' ? 'Correction' : 'Changement de règle'],
					['Sources', String(f?.enonces.length ?? 0)], ['Décidé le', resolution.decideLe]],
				citations: []
			};
		}
		case 'section': {
			const s = donnees.sections.find((x) => x.id === brut);
			const enonces = fait?.enonces.filter((e) => e.section === brut) ?? [];
			const page = impact.pages.find((p) => p.section === brut);
			return {
				titre: s ? `${s.page} · ${s.titre}` : brut, genre: 'Source',
				lignes: [['Version (commit)', s?.commit ?? 'inconnue'], ['Valeur énoncée', enonces.map((e) => e.valeur).join(', ') || 'aucune pour ce fait'],
					['À corriger', page ? 'Oui : porte une autre valeur que la décision' : 'Non'], ...(s?.url ? [['Adresse', s.url] as [string, string]] : [])],
				citations: enonces.map((e) => ({ texte: e.citation, source: s?.page ?? brut }))
			};
		}
		case 'assistant': {
			const recus = impact.recus.filter((r) => r.recu.via === n.libelle);
			return { titre: n.libelle, genre: 'Assistant', lignes: [['Reçus enregistrés', String(recus.length)], ['Destinataires', String(new Set(recus.map((r) => r.recu.destinataire)).size)]], citations: [] };
		}
		case 'groupe_recus': {
			const recus = impact.recus.filter((r) => r.classement === n.classement && r.recu.via === n.via);
			return {
				titre: n.libelle, genre: 'Groupe de reçus',
				lignes: [['Reçus', String(n.compte ?? recus.length)], ['Destinataires uniques', String(new Set(recus.map((r) => r.recu.destinataire)).size)],
					['Explication du moteur', recus[0]?.preuve ?? 'aucune']],
				citations: []
			};
		}
		case 'destinataire': {
			const recus = impact.recus.filter((r) => r.recu.destinataire === brut);
			const corr = Object.values(incident.corrections).find((c) => c.cible.type === 'personne' && c.cible.destinataire === brut);
			return {
				titre: brut, genre: 'Destinataire (pseudonyme)',
				lignes: [['Reçus', String(recus.length)], ['Verdicts', [...new Set(recus.map((r) => r.classement))].join(', ')], ['Correction', corr?.etat ?? 'aucune']],
				citations: []
			};
		}
		case 'groupe_destinataires':
			return { titre: n.libelle, genre: 'Destinataires regroupés', lignes: [['Destinataires', String(n.compte ?? 0)], ['Pourquoi regroupés', 'Trop nombreux pour être dessinés un par un']], citations: [] };
		case 'noeud_cerveau':
			return { titre: n.libelle, genre: 'Élément du cerveau', lignes: [['Lien', 'Dépendance enregistrée dans le cerveau']], citations: [] };
	}
}
