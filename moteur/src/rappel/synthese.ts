import type { DonneesCerveau, Fait, Section } from '../types.ts';
import type { RecuTrace, Resolution } from './types.ts';

// Synthetic receipts for load and edge-case testing. Pure and seeded: the same inputs give the same output.

export const categories = [
	'correct', 'incorrect', 'historique', 'sansRapport', 'sansDate', 'doublonDestinataire', 'repete', 'malforme'
] as const;
export type Categorie = (typeof categories)[number];
export type Melange = Record<Categorie, number>;
type Corpus = Pick<DonneesCerveau, 'faits' | 'sections'>;
export type Synthese = { donnees: Corpus; recus: RecuTrace[]; categories: Categorie[] };

export const VIA_SYNTHETIQUE = 'générateur synthétique';
const JOUR = 86_400_000;
const FAITS_SANS_RAPPORT = 3;

/** mulberry32: tiny, fast, good enough for test data. */
export function prng(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const jourISO = (ms: number) => new Date(ms).toISOString().slice(0, 10);
function msJour(date: string, nom: string): number {
	const ms = Date.parse(date.slice(0, 10));
	if (!Number.isFinite(ms)) throw new Error(`${nom} n'est pas une date ISO : ${date}`);
	return ms;
}

function faitsSansRapport(): { faits: Fait[]; sections: Section[] } {
	const faits: Fait[] = [];
	const sections: Section[] = [];
	for (let i = 1; i <= FAITS_SANS_RAPPORT; i++) {
		const valeur = String(10 * i + 5);
		const citation = `${valeur} unités`;
		sections.push({ id: `S-synth-${i}`, page: `Page synthétique ${i}`, titre: 'Hors sujet', url: '', commit: 'synth', texte: citation });
		faits.push({
			id: `F-synth-${i}`, sujet: `Fait synthétique sans rapport ${i}`, unite: 'unités', verite: null, tranche_par: null,
			enonces: [{ section: `S-synth-${i}`, valeur, citation }]
		});
	}
	return { faits, sections };
}

export function genererSynthese(
	base: Corpus, resolution: Resolution, options: { graine: number; taille: number; melange: Melange }
): Synthese {
	const { graine, taille, melange } = options;
	if (!Number.isInteger(taille) || taille < 0) throw new Error(`Taille invalide : ${taille}`);
	const poids = categories.map((c) => melange[c]);
	if (poids.some((p) => !Number.isFinite(p) || p < 0)) throw new Error('Les poids du mélange doivent être positifs.');
	const totalPoids = poids.reduce((a, b) => a + b, 0);
	if (taille > 0 && totalPoids === 0) throw new Error('Le mélange est vide.');

	const fait = base.faits.find((f) => f.id === resolution.fait);
	if (!fait) throw new Error(`Fait inconnu : ${resolution.fait}`);
	const sections = new Map(base.sections.map((s) => [s.id, s]));
	const sectionDe = (valeur: string) =>
		sections.get(fait.enonces.find((e) => e.valeur === valeur && sections.has(e.section))?.section ?? '') ??
		sections.get(fait.enonces.find((e) => sections.has(e.section))?.section ?? '');
	const sectionJuste = sectionDe(resolution.valeur);
	if (!sectionJuste) throw new Error(`Le fait ${fait.id} n'a aucune section connue.`);
	const fausses = [...new Set(fait.enonces.map((e) => e.valeur).filter((v) => v !== resolution.valeur))];
	if (resolution.valeurPrecedente && resolution.valeurPrecedente !== resolution.valeur && !fausses.includes(resolution.valeurPrecedente)) {
		fausses.push(resolution.valeurPrecedente);
	}
	if (melange.incorrect > 0 || melange.doublonDestinataire > 0) {
		if (!fausses.length) throw new Error('Aucune valeur fausse disponible pour les reçus incorrects.');
	}
	if (melange.historique > 0 && (!resolution.effetLe || !resolution.valeurPrecedente)) {
		throw new Error('Les reçus historiques exigent une date d’effet et une valeur précédente.');
	}

	const decision = msJour(resolution.decideLe, 'decideLe');
	const effet = resolution.effetLe ? msJour(resolution.effetLe, 'effetLe') : null;
	// Wrong and correct answers land after the effective date, so a 'changement' classifies them 'errone' / 'juste'.
	const debut = effet ?? decision - 90 * JOUR;
	const fin = Math.max(debut, decision);
	const extra = faitsSansRapport();
	const hasard = prng(graine);
	const entier = (n: number) => Math.floor(hasard() * n);
	const choisir = <T>(liste: readonly T[]): T => liste[entier(liste.length)];
	const jourEntre = (de: number, a: number) => jourISO(de + entier(Math.round((a - de) / JOUR) + 1) * JOUR);
	const tirer = (): Categorie => {
		let x = hasard() * totalPoids;
		for (let i = 0; i < categories.length; i++) if ((x -= poids[i]) < 0) return categories[i];
		// Float rounding can leave x ≥ 0 after the loop: fall back to the last weighted category.
		let i = categories.length - 1;
		while (poids[i] === 0) i--;
		return categories[i];
	};

	const recus: RecuTrace[] = [];
	const cats: Categorie[] = [];
	const modele = (n: number, valeur: string, section: Section, date: string): RecuTrace => ({
		id: `SYN-${graine}-${n}`, question: `${fait.sujet} ?`, fait: fait.id, valeur_donnee: valeur, section: section.id,
		destinataire: `synth-${String(n).padStart(6, '0')}`, date, via: VIA_SYNTHETIQUE, origine: 'synthetique', commit: section.commit
	});
	for (let n = 1; n <= taille; n++) {
		let categorie = tirer();
		if ((categorie === 'repete' || categorie === 'doublonDestinataire') && !recus.length) categorie = 'correct';
		const faux = () => { const v = choisir(fausses); return modele(n, v, sectionDe(v) ?? sectionJuste, jourEntre(debut, fin)); };
		let recu: RecuTrace;
		switch (categorie) {
			case 'correct': recu = modele(n, resolution.valeur, sectionJuste, jourEntre(debut, fin)); break;
			case 'incorrect': recu = faux(); break;
			case 'historique': {
				const v = resolution.valeurPrecedente as string;
				recu = modele(n, v, sectionDe(v) ?? sectionJuste, jourEntre((effet as number) - 180 * JOUR, (effet as number) - JOUR));
				break;
			}
			case 'sansRapport': {
				const autre = choisir(extra.faits);
				const s = extra.sections.find((x) => x.id === autre.enonces[0].section) as Section;
				recu = { ...modele(n, autre.enonces[0].valeur, s, jourEntre(debut, fin)), fait: autre.id, question: `${autre.sujet} ?` };
				break;
			}
			case 'sansDate': {
				const { date: _, ...sans } = faux();
				recu = sans as RecuTrace;
				break;
			}
			case 'doublonDestinataire': recu = { ...faux(), destinataire: choisir(recus).destinataire }; break;
			case 'repete': recu = { ...choisir(recus) }; break;
			case 'malforme': {
				const r = faux();
				const defauts: Partial<RecuTrace>[] = [{ section: 'S-inexistante' }, { date: `${r.date.slice(0, 4)}-02-30` }, { destinataire: '' }];
				recu = { ...r, ...choisir(defauts) };
				break;
			}
		}
		recus.push(recu);
		cats.push(categorie);
	}
	return {
		donnees: { faits: [...base.faits, ...extra.faits], sections: [...base.sections, ...extra.sections] },
		recus,
		categories: cats
	};
}
