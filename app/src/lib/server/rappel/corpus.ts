import type { DonneesCerveau } from '@brainscan/moteur/types.ts';

export function domainesPublics(donnees: DonneesCerveau): string[] {
	return donnees.vues.filter((vue) => vue.publique).flatMap((vue) => vue.domaines);
}

export function corpusRappel(donnees: DonneesCerveau, domaines: readonly string[]) {
	const ids = new Set(donnees.noeuds.filter((n) => domaines.includes(n.domaine)).map((n) => n.id));
	const faits = donnees.faits.filter((f) => ids.has(f.id));
	const references = new Set(faits.flatMap((f) => f.enonces.map((e) => e.section)));
	return { faits, sections: donnees.sections.filter((s) => references.has(s.id)) };
}
