import { verifier } from '@brainscan/moteur/moteur.ts';
import type { DonneesCerveau, Noeud } from '@brainscan/moteur/types.ts';
import type { Classement, Impact } from '../types.ts';

export type GenreNoeudImpact =
	| 'fait' | 'section' | 'assistant' | 'groupe_recus' | 'destinataire' | 'groupe_destinataires' | 'noeud_cerveau';
export type NoeudImpact = { id: string; genre: GenreNoeudImpact; libelle: string; compte?: number; classement?: Classement; via?: string };
export type NatureLien = 'provenance_verifiee' | 'dependance_confirmee' | 'dependance_potentielle' | 'hypothese_ia';
export type LienImpact = { source: string; cible: string; nature: NatureLien };
export type GrapheImpact = { noeuds: NoeudImpact[]; liens: LienImpact[] };
type Donnees = Pick<DonneesCerveau, 'faits' | 'sections' | 'liens'> & { noeuds?: Noeud[] };

const ordre: Classement[] = ['errone', 'incertain', 'invalide', 'perime', 'exception', 'deja_corrige', 'juste'];

/**
 * Fact → section → assistant → receipt group → recipient, from recorded data only.
 * Never more than `maxGroupes` individual recipients: the rest are counted per group.
 */
export function grapheImpact(impact: Impact, donnees: Donnees, opts: { maxGroupes: number }): GrapheImpact {
	if (!Number.isInteger(opts.maxGroupes) || opts.maxGroupes < 0) throw new Error(`maxGroupes invalide : ${opts.maxGroupes}`);
	const fait = donnees.faits.find((f) => f.id === impact.fait);
	if (!fait) throw new Error(`Fait inconnu : ${impact.fait}`);
	const sections = new Map(donnees.sections.map((s) => [s.id, s]));
	const noeuds = new Map<string, NoeudImpact>();
	const liens = new Map<string, LienImpact>();
	const noeud = (n: NoeudImpact) => { if (!noeuds.has(n.id)) noeuds.set(n.id, n); return n.id; };
	const lier = (source: string, cible: string, nature: NatureLien) => {
		const cle = JSON.stringify([source, cible, nature]);
		if (!liens.has(cle)) liens.set(cle, { source, cible, nature });
	};
	const noeudSection = (id: string) => {
		const s = sections.get(id);
		return s ? noeud({ id: `section:${id}`, genre: 'section', libelle: `${s.page} · ${s.titre}` }) : null;
	};

	const idFait = noeud({ id: `fait:${fait.id}`, genre: 'fait', libelle: fait.sujet });
	for (const e of fait.enonces) {
		const s = sections.get(e.section);
		// Only a quote found in its section counts as verified provenance.
		if (s && verifier(e, s)) lier(idFait, noeudSection(e.section) as string, 'provenance_verifiee');
	}

	type Groupe = { id: string; classement: Classement; destinataires: Map<string, number> };
	const groupes = new Map<string, Groupe>();
	const poids = new Map<string, number>();
	for (const { recu, classement } of impact.recus) {
		const via = typeof recu.via === 'string' && recu.via ? recu.via : 'assistant inconnu';
		const idAssistant = noeud({ id: `assistant:${via}`, genre: 'assistant', libelle: via });
		const idSection = typeof recu.section === 'string' ? noeudSection(recu.section) : null;
		if (idSection) lier(idSection, idAssistant, 'provenance_verifiee');
		const idGroupe = `groupe:${classement}:${via}`;
		let groupe = groupes.get(idGroupe);
		if (!groupe) {
			groupe = { id: idGroupe, classement, destinataires: new Map() };
			groupes.set(idGroupe, groupe);
			noeud({ id: idGroupe, genre: 'groupe_recus', libelle: `${classement} · ${via}`, compte: 0, classement, via });
			lier(idAssistant, idGroupe, 'provenance_verifiee');
		}
		const n = noeuds.get(idGroupe) as NoeudImpact;
		n.compte = (n.compte ?? 0) + 1;
		if (typeof recu.destinataire === 'string' && recu.destinataire) {
			groupe.destinataires.set(recu.destinataire, (groupe.destinataires.get(recu.destinataire) ?? 0) + 1);
			poids.set(recu.destinataire, (poids.get(recu.destinataire) ?? 0) + 1);
		}
	}

	// Recipients needing correction come first, then the most frequent: those are the ones worth showing one by one.
	const aCorriger = new Set(impact.destinataires);
	const montres = new Set([...poids.keys()]
		.sort((a, b) => Number(aCorriger.has(b)) - Number(aCorriger.has(a)) || (poids.get(b) as number) - (poids.get(a) as number) || (a < b ? -1 : 1))
		.slice(0, opts.maxGroupes));
	const tries = [...groupes.values()].sort((a, b) => ordre.indexOf(a.classement) - ordre.indexOf(b.classement));
	for (const groupe of tries) {
		let reste = 0;
		for (const destinataire of groupe.destinataires.keys()) {
			if (montres.has(destinataire)) {
				lier(groupe.id, noeud({ id: `destinataire:${destinataire}`, genre: 'destinataire', libelle: destinataire }), 'provenance_verifiee');
			} else reste++;
		}
		if (reste) {
			const id = noeud({ id: `autres:${groupe.id}`, genre: 'groupe_destinataires', libelle: `${reste} autres destinataires`, compte: reste });
			lier(groupe.id, id, 'provenance_verifiee');
		}
	}

	// Recorded dependencies touching what is already drawn; a human-validated link is confirmed, otherwise potential.
	const libelles = new Map((donnees.noeuds ?? []).map((n) => [n.id, n.libelle]));
	const idBrut = (id: string) => donnees.faits.some((f) => f.id === id) ? `fait:${id}` : sections.has(id) ? `section:${id}` : null;
	for (const l of donnees.liens) {
		if (l.type !== 'depend') continue;
		const [a, b] = [idBrut(l.source), idBrut(l.cible)];
		if (!(a && noeuds.has(a)) && !(b && noeuds.has(b))) continue;
		const extremite = (brut: string, id: string | null) => {
			if (id) {
				if (id.startsWith('fait:')) return noeud({ id, genre: 'fait', libelle: donnees.faits.find((f) => `fait:${f.id}` === id)?.sujet ?? brut });
				return noeudSection(brut) as string;
			}
			return noeud({ id: `cerveau:${brut}`, genre: 'noeud_cerveau', libelle: libelles.get(brut) ?? brut });
		};
		lier(extremite(l.source, a), extremite(l.cible, b), l.valide ? 'dependance_confirmee' : 'dependance_potentielle');
	}
	return { noeuds: [...noeuds.values()], liens: [...liens.values()] };
}
