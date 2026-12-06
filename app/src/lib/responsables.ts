import type { DonneesCerveau, Fait } from '@brainscan/moteur/types.ts';

// Who owns a page, read from the brain's own links: nothing is assigned here.

type Cerveau = Pick<DonneesCerveau, 'noeuds' | 'liens'>;

/** The team a section belongs to, or null. A link an AI proposed and no human approved does not count. */
export function equipe(section: string, { noeuds, liens }: Cerveau): string | null {
	const cibles = liens.filter((l) => l.type === 'appartient' && l.valide && l.source === section).map((l) => l.cible);
	return noeuds.find((n) => n.type === 'equipe' && cibles.includes(n.id))?.libelle ?? null;
}

/** The teams owning at least one page that states this fact, in the order of the pages: the people who can decide. */
export const responsables = (fait: Fait, cerveau: Cerveau): string[] => [
	...new Set(fait.enonces.map((e) => equipe(e.section, cerveau)).filter((nom) => nom !== null))
];

/** "Équipe A", "Équipe A et Équipe B", "Équipe A, Équipe B et Équipe C". */
export const enumerer = (noms: string[], et = 'et') =>
	noms.length < 2 ? (noms[0] ?? '') : `${noms.slice(0, -1).join(', ')} ${et} ${noms.at(-1)}`;
