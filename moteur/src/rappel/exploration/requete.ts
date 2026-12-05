import { jourISO } from '../provenance.ts';
import type { Classement, RecuClasse } from '../types.ts';

export type RequeteRecus = {
	texte?: string;
	classements?: readonly Classement[];
	via?: readonly string[];
	faits?: readonly string[];
	/** Inclusive ISO days. A receipt without a valid date never falls inside a period. */
	du?: string;
	au?: string;
	tri?: 'date' | 'classement' | 'destinataire';
	ordre?: 'asc' | 'desc';
	/** 1-based. */
	page?: number;
	parPage?: number;
};
export type PageRecus = { lignes: RecuClasse[]; total: number; page: number; pages: number };
export type CleGroupe = 'classement' | 'via' | 'fait' | 'section' | 'mois' | 'destinataire';
export type GroupeRecus = { cle: string; total: number; destinataires: number };

export const PAR_PAGE_MAX = 200;
export const DATE_INCONNUE = 'date inconnue';
const rangs: Record<Classement, number> = { errone: 0, incertain: 1, invalide: 2, perime: 3, exception: 4, deja_corrige: 5, juste: 6 };
const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const texte = (v: unknown) => (typeof v === 'string' ? v : '');

function jourValide(nom: string, v: string | undefined): string | null {
	if (v === undefined || v === '') return null;
	const jour = jourISO(v);
	if (!jour) throw new Error(`${nom} n’est pas une date AAAA-MM-JJ : ${v}`);
	return jour;
}

export function interrogerRecus(recus: readonly RecuClasse[], q: RequeteRecus): PageRecus {
	const parPage = Math.min(PAR_PAGE_MAX, Math.max(1, Math.floor(q.parPage ?? 50)));
	const du = jourValide('du', q.du);
	const au = jourValide('au', q.au);
	const motif = q.texte?.trim() ? new RegExp(echapper(q.texte.trim()), 'iu') : null;
	const classements = q.classements?.length ? new Set(q.classements) : null;
	const via = q.via?.length ? new Set(q.via) : null;
	const faits = q.faits?.length ? new Set(q.faits) : null;

	const trouves: RecuClasse[] = [];
	for (const r of recus) {
		const { recu } = r;
		if (classements && !classements.has(r.classement)) continue;
		if (via && !via.has(recu.via)) continue;
		if (faits && !faits.has(recu.fait)) continue;
		if (du || au) {
			const jour = jourISO(recu.date);
			if (!jour || (du && jour < du) || (au && jour > au)) continue;
		}
		if (motif && !motif.test(texte(recu.question)) && !motif.test(texte(recu.destinataire)) && !motif.test(texte(recu.id))) continue;
		trouves.push(r);
	}

	if (q.tri) {
		const sens = q.ordre === 'desc' ? -1 : 1;
		const cle: (r: RecuClasse) => string | number =
			q.tri === 'classement' ? (r) => rangs[r.classement]
			: q.tri === 'destinataire' ? (r) => texte(r.recu.destinataire)
			: (r) => texte(r.recu.date);
		trouves.sort((a, b) => {
			const [x, y] = [cle(a), cle(b)];
			// Undated receipts sort last whatever the direction.
			if (q.tri === 'date' && x !== y && (x === '' || y === '')) return x === '' ? 1 : -1;
			return x === y ? 0 : (x < y ? -1 : 1) * sens;
		});
	}
	const total = trouves.length;
	const pages = Math.max(1, Math.ceil(total / parPage));
	const page = Math.min(pages, Math.max(1, Math.floor(q.page ?? 1)));
	return { lignes: trouves.slice((page - 1) * parPage, page * parPage), total, page, pages };
}

export function grouperRecus(recus: readonly RecuClasse[], par: CleGroupe): GroupeRecus[] {
	const groupes = new Map<string, { total: number; destinataires: Set<string> }>();
	for (const { recu, classement } of recus) {
		const cle = par === 'classement' ? classement
			: par === 'mois' ? (jourISO(recu.date)?.slice(0, 7) ?? DATE_INCONNUE)
			: texte(recu[par]) || 'inconnu';
		let g = groupes.get(cle);
		if (!g) groupes.set(cle, (g = { total: 0, destinataires: new Set() }));
		g.total++;
		g.destinataires.add(texte(recu.destinataire));
	}
	return [...groupes].map(([cle, g]) => ({ cle, total: g.total, destinataires: g.destinataires.size }))
		.sort((a, b) => b.total - a.total || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
}
