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
	['publication', 'publier', 'divulgation', 'divulguer', 'public', 'publique'],
	['presenter', 'presentation', 'pitch'],
	['premier', '1er', 'first'],
	['deuxieme', '2e', 'second'],
	['troisieme', '3e', 'third']
];

/** Lower case, no accents, no stop words, a final plural "s" removed; a short word kept only if it is an ordinal ("3e", "1er"), not a bare number ("3.6" is no "3"). */
const mots = (texte: string) =>
	texte
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.split(/[^a-z0-9]+/)
		.map(singulier)
		.filter((m) => (m.length > 2 || /^\d+[a-z]+$/.test(m)) && !VIDES.has(m));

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

/** BM25 score of each document (a list of words) for weighted query words. */
function bm25(poids: Map<string, number>, docs: string[][]): number[] {
	const moyenne = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1);
	const idf = new Map(
		[...poids.keys()].map((m) => {
			const df = docs.filter((d) => d.includes(m)).length;
			return [m, Math.log(1 + (docs.length - df + 0.5) / (df + 0.5))];
		})
	);
	return docs.map((doc) => {
		let score = 0;
		for (const [m, p] of poids) {
			const tf = doc.filter((d) => d === m).length;
			if (tf) score += p * idf.get(m)! * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / moyenne)));
		}
		return score;
	});
}

// An article number as people write it: « 3.6 », « 6.2 bis ».
const ARTICLE = /(?<!\d)\d+\.\d+(?: (?:bis|ter)\b)?/g;

/** The facts stated by the articles a question names by their number (« le règlement 3.6 »); none when it names no article of the brain. */
export function parArticle(question: string, donnees: Pick<DonneesCerveau, 'noeuds' | 'faits'>): string[] {
	const nommes = new Set(question.toLowerCase().match(ARTICLE));
	if (!nommes.size) return [];
	const libelle = new Map(donnees.noeuds.map((n) => [n.id, n.libelle.toLowerCase()]));
	const enonce = (section: string) => (libelle.get(section)?.match(ARTICLE) ?? []).some((a) => nommes.has(a));
	return donnees.faits.filter((f) => f.enonces.some((e) => enonce(e.section))).map((f) => f.id);
}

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
	// One shared word is a coincidence, not an answer: "premier prix" must not find the first tie-break rule.
	// A question of two words or more needs two of them (or their synonyms) in the fact.
	// A word most facts share names a source (« règlement »), not a fact: it cannot be what the question asks about.
	const demandes = [...new Set(mots(question))].filter((m) => docs.filter((d) => d.includes(m)).length <= docs.length / 2);
	const couverts = (doc: string[]) => demandes.filter((m) => [m, ...(groupes.get(m) ?? [])].some((x) => doc.includes(x))).length;
	// A name in the fact's subject (« Paris ») must be in the question: « une nuit d'hôtel à Lyon » shares
	// « nuit » and « hôtel » with the Paris cap, yet asks about another city.
	const dits = new Set(mots(question));
	const nomme = (i: number) => mots(faits[i].sujet.split(' ').slice(1).filter((m) => /^\p{Lu}/u.test(m)).join(' ')).every((m) => dits.has(m));
	const assez = (i: number) => demandes.length > 0 && couverts(docs[i]) >= Math.min(2, demandes.length) && nomme(i);
	const scores = bm25(ponderer(question), docs).map((score, i) => ({ fait: faits[i], score, i }));
	// A question that names an article asks for what that article states, whatever its other words: all its facts, the closest first.
	const article = new Set(parArticle(question, { noeuds: donnees.noeuds, faits }));
	const classes = scores.filter((s) => (article.size ? article.has(s.fait.id) : s.score > 0 && assez(s.i))).sort((a, b) => b.score - a.score);
	if (!classes.length) return { faits: [], sections: [], chemin: [] };

	// Close runners-up are returned too; the caller answers with the first.
	const retenus = classes.filter((s) => article.size || s.score >= classes[0].score / 2).map((s) => s.fait);
	const sections = retenus[0].enonces.map((e) => e.section);
	return {
		faits: retenus.map((f) => f.id),
		sections,
		chemin: [...sections, retenus[0].id]
	};
}

export type Suggestion = { noeud: string; raison: string };

/**
 * Which existing nodes a new one should link to, from its words alone: a page by its title and text,
 * any other node by its label and its neighbours' labels. Each suggestion says which words it shares.
 */
export function suggerer(texte: string, donnees: Pick<DonneesCerveau, 'noeuds' | 'liens' | 'sections'>, max = 5): Suggestion[] {
	const libelle = new Map(donnees.noeuds.map((n) => [n.id, n.libelle]));
	const section = new Map(donnees.sections.map((s) => [s.id, s]));
	const voisins = (id: string) =>
		donnees.liens.flatMap((l) => (l.source === id ? [l.cible] : l.cible === id ? [l.source] : [])).map((v) => libelle.get(v) ?? '');
	const docs = donnees.noeuds.map((n) => {
		const s = section.get(n.id);
		return [...Array(3).fill(n.libelle), ...(s ? [s.titre, s.texte] : voisins(n.id))].flatMap(mots);
	});
	const poids = ponderer(texte);
	// Reasons quote the words as typed ("frais"), not as normalised for scoring ("frai").
	const tels = new Map(texte.split(/[\s,.;:!?'’()]+/).flatMap((w) => mots(w).map((m) => [m, w.toLowerCase()] as const)));
	const classes = bm25(poids, docs)
		.map((score, i) => ({ i, score }))
		.filter((s) => s.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, max);
	// Far weaker than the best is noise: a word met once in a neighbour's label.
	const seuil = (classes[0]?.score ?? 0) / 3;
	return classes.filter((c) => c.score >= seuil).map(({ i }) => {
		const communs = [...new Set(docs[i])].filter((m) => poids.has(m));
		return { noeud: donnees.noeuds[i].id, raison: `mots en commun : ${communs.map((m) => tels.get(m) ?? m).join(', ')}` };
	});
}
