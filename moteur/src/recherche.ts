import type { DonneesCerveau, ResultatRecherche, Vue } from './types';

// BM25 over each fact's words (subject, labels, quotes), with the question expanded by synonyms.
// No model, no index file: at a few hundred facts, scoring them all per question is instant.

// Words that say nothing about which fact is asked; units too, so "combien de jours de congés"
// does not match every fact counted in days.
const singulier = (m: string) => (m.length > 3 && m.endsWith('s') ? m.slice(0, -1) : m);
const VIDES = new Set(
	'quel quelle quels quelles tous tout toute toutes est sont les des une pour par sur dans avec qui que quoi combien comment puis peut peux faut doit dois mon mes notre nos votre vos cette ces aux jour semaine mois annee heure euro'
		.split(' ')
		.map(singulier)
);

// Each group is a set of interchangeable words; a question word brings in its whole group at half weight.
const SYNONYMES = [
	['repas', 'dejeuner', 'diner', 'restaurant', 'midi'],
	['deplacement', 'mission', 'voyage', 'deplacer'],
	['plafond', 'maximum', 'limite', 'depenser', 'rembourse', 'remboursement', 'rembourser'],
	['teletravail', 'teletravailler', 'remote', 'distance', 'domicile', 'maison'],
	['passe', 'mdp', 'password'],
	['renouvellement', 'renouveler', 'changer', 'rotation', 'expiration', 'expirer'],
	['faille', 'vulnerabilite', 'cve'],
	['publication', 'publier', 'divulgation', 'divulguer', 'public', 'publique']
];

/** Lower case, no accents, no stop words, a final plural "s" removed. */
const mots = (texte: string) =>
	texte
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.split(/[^a-z0-9]+/)
		.map(singulier)
		.filter((m) => m.length > 2 && !VIDES.has(m));

const groupes = new Map(SYNONYMES.flatMap((g) => g.flatMap(mots).map((m) => [m, g.flatMap(mots)] as const)));

/** Question words with weights: 1 for the word itself, 0.5 for its synonyms. */
function ponderer(question: string): Map<string, number> {
	const poids = new Map<string, number>();
	for (const m of mots(question)) {
		for (const s of groupes.get(m) ?? []) poids.set(s, Math.max(poids.get(s) ?? 0, 0.5));
		poids.set(m, 1);
	}
	return poids;
}

const K1 = 1.2;
const B = 0.75;

export function rechercher(question: string, donnees: Pick<DonneesCerveau, 'noeuds' | 'faits'>, vue?: Vue): ResultatRecherche {
	const noeud = new Map(donnees.noeuds.map((n) => [n.id, n]));
	const faits = donnees.faits.filter((f) => !vue || vue.domaines.includes(noeud.get(f.id)?.domaine ?? ''));
	// The subject counts three times, the labels twice: they name the fact, the quotes only mention it.
	const docs = faits.map((f) =>
		[
			...Array(3).fill(f.sujet),
			...Array(2).fill(noeud.get(f.id)?.libelle ?? ''),
			...f.enonces.flatMap((e) => [noeud.get(e.section)?.libelle ?? '', e.citation])
		].flatMap(mots)
	);
	const moyenne = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1);
	const poids = ponderer(question);
	const idf = new Map(
		[...poids.keys()].map((m) => {
			const df = docs.filter((d) => d.includes(m)).length;
			return [m, Math.log(1 + (docs.length - df + 0.5) / (df + 0.5))];
		})
	);

	const scores = docs.map((doc, i) => {
		let score = 0;
		for (const [m, p] of poids) {
			const tf = doc.filter((d) => d === m).length;
			if (tf) score += p * idf.get(m)! * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / moyenne)));
		}
		return { fait: faits[i], score };
	});
	const classes = scores.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
	if (!classes.length) return { faits: [], sections: [], chemin: [] };

	// Close runners-up are returned too; the caller answers with the first.
	const retenus = classes.filter((s) => s.score >= classes[0].score / 2).map((s) => s.fait);
	const sections = retenus[0].enonces.map((e) => e.section);
	return {
		faits: retenus.map((f) => f.id),
		sections,
		chemin: [...sections, retenus[0].id]
	};
}
