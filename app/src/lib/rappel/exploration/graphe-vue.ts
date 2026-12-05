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
export type Disposition = { largeur: number; hauteur: number; noeuds: NoeudPlace[]; liens: LienPlace[] };

const LIGNE = 40;
const MARGE = 34;

export function disposer(g: GrapheImpact, largeur = 1100): Disposition {
	const utilisees = [...new Set(g.noeuds.map((n) => COLONNES[n.genre]))].sort((a, b) => a - b);
	const parColonne = utilisees.map((c) => g.noeuds.filter((n) => COLONNES[n.genre] === c));
	const hauteur = Math.max(1, ...parColonne.map((c) => c.length)) * LIGNE + 2 * MARGE;
	// Labels sit right of their dot: the last column needs room for them.
	const pas = utilisees.length > 1 ? (largeur - 40 - 190) / (utilisees.length - 1) : 0;
	const xs = utilisees.map((_, i) => (utilisees.length > 1 ? 40 + i * pas : largeur / 2));
	const places = new Map<string, NoeudPlace>();
	parColonne.forEach((noeuds, i) => {
		// Each column is centred vertically, so a short column does not hug the top edge.
		const haut = (hauteur - noeuds.length * LIGNE) / 2 + LIGNE / 2;
		noeuds.forEach((n, j) => places.set(n.id, { ...n, x: xs[i], y: haut + j * LIGNE }));
	});
	const liens = g.liens.map((l) => {
		const [a, b] = [places.get(l.source), places.get(l.cible)];
		if (!a || !b) throw new Error(`Lien vers un nœud absent : ${l.source} → ${l.cible}`);
		const mx = (a.x + b.x) / 2;
		return { ...l, d: `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}` };
	});
	return { largeur, hauteur, noeuds: [...places.values()], liens };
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
