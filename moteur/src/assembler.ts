import { verifier } from './moteur.ts';
import type { DonneesCerveau, Enonce, Lien, Noeud, Section } from './types.ts';

/** What the extraction hands over: facts with their quotes, plus the teams, tools... the documents name. */
export type Extraction = Pick<DonneesCerveau, 'vues' | 'source'> & {
	faits: { id: string; sujet: string; unite: string; domaine: string; enonces: Enonce[] }[];
	noeuds: Omit<Noeud, 'x' | 'y' | 'z'>[];
	/** Links between those nodes and the facts or sections; the links from a fact to its pages are added here. */
	liens: Omit<Lien, 'valide'>[];
};

// Each domain gets its own region of the brain; nodes spread around its centre on a golden-angle spiral.
const CENTRES = [
	[-60, 20, 0],
	[70, 0, 0],
	[0, 85, 0],
	[0, -60, 20],
	[-20, -20, -60]
];

/** A brain where every statement is checked against its section. Throws listing every quote that fails. */
export function assembler(sections: Section[], x: Extraction): DonneesCerveau {
	const parId = new Map(sections.map((s) => [s.id, s]));
	const fautes = x.faits.flatMap((f) =>
		f.enonces.flatMap((e) => {
			const s = parId.get(e.section);
			return !s ? [`${f.id} : section inconnue ${e.section}`] : verifier(e, s) ? [] : [`${f.id} : « ${e.citation} » absent de ${e.section} ou sans « ${e.valeur} »`];
		})
	);
	if (fautes.length) throw new Error(`Énoncés refusés :\n${fautes.join('\n')}`);

	const utiles = [...new Set(x.faits.flatMap((f) => f.enonces.map((e) => e.section)))].map((id) => parId.get(id)!);
	const domaineDe = new Map(x.faits.flatMap((f) => f.enonces.map((e) => [e.section, f.domaine] as const)));
	const domaines = [...new Set([...x.faits.map((f) => f.domaine), ...x.noeuds.map((n) => n.domaine)])];
	const sansPlace: Omit<Noeud, 'x' | 'y' | 'z'>[] = [
		...x.faits.map((f) => ({ id: f.id, type: 'fait' as const, libelle: f.sujet, domaine: f.domaine })),
		...utiles.map((s) => ({ id: s.id, type: 'section' as const, libelle: `${s.page} · ${s.titre}`, domaine: domaineDe.get(s.id)! })),
		...x.noeuds
	];
	const rang = new Map<string, number>();
	const noeuds = sansPlace.map((n) => {
		const k = rang.get(n.domaine) ?? 0;
		rang.set(n.domaine, k + 1);
		const [cx, cy, cz] = CENTRES[domaines.indexOf(n.domaine) % CENTRES.length];
		const a = k * 2.39996;
		const r = 12 + 7 * Math.sqrt(k);
		return { ...n, x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)), z: Math.round(cz + (k % 3) * 12 - 12) };
	});
	const ids = new Set(noeuds.map((n) => n.id));
	const orphelins = x.liens.flatMap((l) => [l.source, l.cible]).filter((id) => !ids.has(id));
	if (orphelins.length) throw new Error(`Liens vers des nœuds absents : ${[...new Set(orphelins)].join(', ')}`);

	return {
		fictif: false,
		source: x.source,
		noeuds,
		liens: [
			...x.faits.flatMap((f) => f.enonces.map((e) => ({ source: f.id, cible: e.section, type: 'enonce' as const, valide: true }))),
			...x.liens.map((l) => ({ ...l, valide: true }))
		],
		sections: utiles,
		faits: x.faits.map(({ id, sujet, unite, enonces }) => ({ id, sujet, unite, enonces, verite: null, tranche_par: null })),
		recus: [],
		vues: x.vues
	};
}
