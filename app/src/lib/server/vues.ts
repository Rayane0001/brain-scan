import { error } from '@sveltejs/kit';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { repondre } from '@brainscan/moteur/moteur.ts';
import { rechercher } from '@brainscan/moteur/recherche.ts';
import type { Fait, Vue } from '@brainscan/moteur/types.ts';

// What an outside AI may read of the published brain, through a view. One place for the REST
// addresses and the MCP door: both say the same thing. Read-only, and no receipt yet: that needs shared storage.

export function ouvrirVue(id: string): Vue {
	const vue = donnees.vues.find((v) => v.id === id);
	if (!vue) error(404, `Vue inconnue : ${id}`);
	return vue;
}

const dansVue = (vue: Vue, id: string) => vue.domaines.includes(donnees.noeuds.find((n) => n.id === id)?.domaine ?? '');

const page = (id: string) => {
	const s = donnees.sections.find((x) => x.id === id);
	if (!s) throw new Error(`Section inconnue : ${id}`);
	return { page: s.page, titre: s.titre, url: s.url };
};

/** The value with its source. On a conflict: the pages that disagree, never their values, so that no AI picks one. */
function dire(fait: Fait) {
	const reponse = repondre(fait, donnees.sections);
	if ('refus' in reponse) {
		return {
			refus: reponse.refus,
			consigne: 'Les pages se contredisent sur ce fait. Ne donnez aucune valeur : un humain doit trancher.',
			pages: reponse.enonces.map((e) => page(e.section))
		};
	}
	return { valeur: reponse.valeur, unite: reponse.unite, source: page(reponse.source.id) };
}

export function chercher(vue: Vue, question: string) {
	const { faits, chemin } = rechercher(question, donnees, vue);
	const fait = donnees.faits.find((f) => f.id === faits[0]);
	return { fait: fait?.id ?? null, sujet: fait?.sujet ?? null, reponse: fait ? dire(fait) : null, chemin };
}

/** One fact of the view, or null when the view does not hold it. */
export function lireFait(vue: Vue, id: string) {
	const fait = donnees.faits.find((f) => f.id === id);
	return fait && dansVue(vue, id) ? { fait: fait.id, sujet: fait.sujet, reponse: dire(fait) } : null;
}

/** The nodes linked to one node, inside the view: how an agent walks the brain. Null when the view does not hold the node. */
export function voisins(vue: Vue, id: string) {
	const noeud = donnees.noeuds.find((n) => n.id === id);
	if (!noeud || !dansVue(vue, id)) return null;
	const decrire = (n: typeof noeud) => ({ id: n.id, type: n.type, libelle: n.libelle });
	return {
		noeud: decrire(noeud),
		voisins: donnees.liens
			.filter((l) => l.source === id || l.cible === id)
			.flatMap((l) => {
				const autre = donnees.noeuds.find((n) => n.id === (l.source === id ? l.cible : l.source));
				return autre && dansVue(vue, autre.id) ? [{ ...decrire(autre), relation: l.type, valide: l.valide }] : [];
			})
	};
}
