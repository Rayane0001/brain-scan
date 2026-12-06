import type {
	Approbations,
	Compteurs,
	DonneesCerveau,
	Enonce,
	EtatFait,
	EtatNoeud,
	Fait,
	Recu,
	Reparation,
	Reponse,
	Section
} from './types';

// Pure functions, no AI, no I/O: every value shown in the product comes from here.

export const clePage = (fait: string, section: string) => `${fait}:${section}`;

/** An extracted statement is acceptable only if its quote is in the section and its value in the quote. */
export function verifier(enonce: Enonce, section: Section): boolean {
	return section.texte.includes(enonce.citation) && enonce.citation.includes(enonce.valeur);
}

// The same value written two ways is not a contradiction: « 4 » and « quatre », « seconde » and « 2nde », « 3 000 » and « 3000 ».
// Values stay as written (each must appear in its quote); only the comparison reads them this way.
const MOTS: Record<string, string> = {
	un: '1', une: '1', deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10',
	douze: '12', quinze: '15', vingt: '20', trente: '30', soixante: '60', cent: '100',
	premier: '1er', premiere: '1er', '1re': '1er', first: '1er',
	second: '2e', seconde: '2e', '2nd': '2e', '2nde': '2e', deuxieme: '2e', troisieme: '3e', third: '3e'
};
export const memeValeur = (valeur: string) =>
	valeur
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1')
		.replace(/(\d),(\d)/g, '$1.$2')
		.split(/\s+/)
		.map((m) => MOTS[m] ?? m)
		.join(' ')
		.trim();

const valeurs = (fait: Fait) => [...new Set(fait.enonces.map((e) => memeValeur(e.valeur)))];

export const enConflit = (fait: Fait) => fait.verite === null && valeurs(fait).length > 1;

export const conflits = (faits: Fait[]) => faits.filter(enConflit);

/** The answer for a fact, or a refusal while its sources disagree. The value never comes from a model. */
export function repondre(fait: Fait, sections: Section[]): Reponse {
	// The rewordings written ahead serve the repair, not the answer: an outside AI would read them as content.
	if (enConflit(fait)) return { refus: 'conflit', enonces: fait.enonces.map(({ reformulations: _, ...e }) => e) };
	const valeur = fait.verite ?? fait.enonces[0]?.valeur;
	const enonce = fait.enonces.find((e) => e.valeur === valeur);
	const source = sections.find((s) => s.id === enonce?.section);
	if (valeur === undefined || !source) throw new Error(`Fait ${fait.id} : aucune source pour sa valeur`);
	return { valeur, unite: fait.unite, source };
}

/** Everything that still carries another value than the decided one. */
export function reparation(fait: Fait, recus: Recu[]): Reparation {
	if (fait.verite === null) return { pages: [], personnes: [] };
	const verite = memeValeur(fait.verite);
	return {
		pages: fait.enonces.filter((e) => memeValeur(e.valeur) !== verite),
		personnes: recus.filter((r) => r.fait === fait.id && memeValeur(r.valeur_donnee) !== verite)
	};
}

/** A human decides the true value. Returns the decided fact and what must be repaired. */
export function trancher(fait: Fait, valeur: string, par: string, recus: Recu[]): { fait: Fait } & Reparation {
	if (!valeurs(fait).includes(memeValeur(valeur))) throw new Error(`Fait ${fait.id} : "${valeur}" n'est énoncé par aucune page`);
	const decide = { ...fait, verite: valeur, tranche_par: par };
	return { fait: decide, ...reparation(decide, recus) };
}

export function etatFait(fait: Fait, recus: Recu[], approuve: Approbations): EtatFait {
	if (enConflit(fait)) return 'conflit';
	const { pages, personnes } = reparation(fait, recus);
	const reste =
		pages.some((e) => !approuve.pages.includes(clePage(fait.id, e.section))) ||
		personnes.some((r) => !approuve.personnes.includes(r.id));
	return reste ? 'desynchronise' : 'accorde';
}

export function etat(faits: Fait[], recus: Recu[], approuve: Approbations): Compteurs {
	const c: Compteurs = { accordes: 0, enConflit: 0, desynchronises: 0 };
	for (const f of faits) {
		const e = etatFait(f, recus, approuve);
		if (e === 'accorde') c.accordes++;
		else if (e === 'conflit') c.enConflit++;
		else c.desynchronises++;
	}
	return c;
}

/** State of every node, for the brain's colours. A section takes the worst state of the facts it states. */
export function etatsNoeuds(
	donnees: Pick<DonneesCerveau, 'noeuds'>,
	faits: Fait[],
	recus: Recu[],
	approuve: Approbations
): Record<string, EtatNoeud> {
	const rang: Record<EtatNoeud, number> = { neutre: 0, accorde: 1, desynchronise: 2, conflit: 3 };
	const etats: Record<string, EtatNoeud> = Object.fromEntries(donnees.noeuds.map((n) => [n.id, 'neutre']));
	const monter = (id: string, e: EtatNoeud) => {
		if (id in etats && rang[e] > rang[etats[id]]) etats[id] = e;
	};
	for (const f of faits) {
		const e = etatFait(f, recus, approuve);
		monter(f.id, e);
		for (const en of f.enonces) {
			const fautive = e === 'desynchronise' && en.valeur !== f.verite && !approuve.pages.includes(clePage(f.id, en.section));
			let etatPage: EtatNoeud = fautive ? 'desynchronise' : 'accorde';
			if (e === 'conflit') etatPage = 'conflit';
			monter(en.section, etatPage);
		}
	}
	return etats;
}
