import type { DonneesCerveau, ResultatRecherche, Vue } from './types';

// Placeholder search by keywords. The real pipeline replaces the body and keeps this signature.

const mots = (texte: string) =>
	texte
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.split(/[^a-z0-9]+/)
		.filter((m) => m.length > 2);

export function rechercher(
	question: string,
	donnees: Pick<DonneesCerveau, 'noeuds' | 'faits'>,
	vue?: Vue
): ResultatRecherche {
	const demandes = mots(question);
	const domaine = (id: string) => donnees.noeuds.find((n) => n.id === id)?.domaine;
	let meilleur: { id: string; score: number; sections: string[] } | null = null;

	for (const fait of donnees.faits) {
		if (vue && !vue.domaines.includes(domaine(fait.id) ?? '')) continue;
		const sujet = mots(fait.sujet);
		const score = demandes.filter((m) => sujet.includes(m)).length;
		if (score > 0 && score > (meilleur?.score ?? 0)) {
			meilleur = { id: fait.id, score, sections: fait.enonces.map((e) => e.section) };
		}
	}

	if (!meilleur) return { faits: [], sections: [], chemin: [] };
	return { faits: [meilleur.id], sections: meilleur.sections, chemin: [...meilleur.sections, meilleur.id] };
}
