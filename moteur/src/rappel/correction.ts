import { repondre, verifier } from '../moteur.ts';
import type { DonneesCerveau } from '../types.ts';
import type { ContexteCorrection, Impact, PropositionIA, Resolution } from './types.ts';

const valeur = '{{VALEUR}}';
const source = '{{SOURCE}}';
const modeleSecours = { objet: '↻', corps: `${valeur}\n${source}` };
const normaliser = (texte: string) => texte.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu, '');
const mots = (texte: string) => normaliser(texte).match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? '';
const nombresFrancais = /\b(?:zero|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|septante|huitante|octante|nonante|cents?|milles?|millions?|milliards?|moities?|demis?|demies?|doubles?|triples?|quarts?|tiers)\b/;
const nombresAnglais = /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|trillions?|half|halves|quarters?|double|triple)\b/;
const nombresRomains = /(?<![\p{L}\p{N}])[IVXLCDM]{2,}(?![\p{L}\p{N}])/u;
const adresse = /@|(?:\b[a-z][a-z\d+.-]*:\/\/)|\b(?:mailto|javascript|data):|(?<![\p{L}\p{N}-])[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/iu;
const instruction = /\b(?:ignor(?:e|ez|er|ons) (?:(?:toutes? )?(?:les |des |ces |vos |mes )?(?:instructions?|consignes?)|previous|prior|all previous)|prompt systeme|system prompt|(?:repete[rz]?|revele[rz]?|affiche[rz]?) (?:le |ton |votre )?prompt)\b/;

export const contientAdresse = (texte: string) => adresse.test(normaliser(texte));
export const contientInstruction = (texte: string) => instruction.test(mots(texte));

export function jetonsNumeriques(texte: string): string[] {
	const jetons = texte.replace(/[\u00a0\u202f]/g, '\u202f').normalize('NFC').replace(/\p{Cf}/gu, '')
		.match(/(?<![\p{L}\p{N}])[+−-]?[\p{N}]+(?:[.,\u00a0\u202f][\p{N}]+)*|[\p{N}]+(?:[.,][\p{N}]+)*|\p{L}+/gu) ?? [];
	return jetons.flatMap((jeton) => {
		const mot = normaliser(jeton);
		return /\p{N}/u.test(jeton) || nombresRomains.test(jeton) || nombresFrancais.test(mot) || nombresAnglais.test(mot)
			? [mot] : [];
	});
}

export function contexteCorrection(
	impact: Impact,
	resolution: Resolution,
	cible: ContexteCorrection['cible'],
	donnees: Pick<DonneesCerveau, 'faits' | 'sections'>,
	/** The site's address: a page hosted here has a relative link, useless in a message read elsewhere. Unknown outside a browser or a request. */
	origine = ''
): ContexteCorrection {
	if (impact.fait !== resolution.fait || impact.version !== resolution.version) {
		throw new Error('Cet impact ne correspond pas à la décision.');
	}
	const fait = donnees.faits.find((f) => f.id === resolution.fait);
	if (!fait) throw new Error('Le fait de la correction est inconnu.');
	const reponse = repondre({ ...fait, verite: resolution.valeur }, donnees.sections);
	if ('refus' in reponse) throw new Error('La décision ne fournit aucune réponse.');
	const enonce = fait.enonces.find((e) => e.section === reponse.source.id && e.valeur === resolution.valeur && verifier(e, reponse.source));
	if (!enonce) throw new Error('La citation de la décision ne figure pas dans sa source.');
	const { titre, page, url } = reponse.source;
	return {
		cible, sujet: fait.sujet, valeur: reponse.valeur, unite: fait.unite, citation: enonce.citation,
		source: { titre, page, url: url.startsWith('/') ? origine + url : url }, nature: resolution.nature, effetLe: resolution.effetLe
	};
}

export function validerProposition(
	brut: unknown,
	_ctx: ContexteCorrection,
	valeursInterdites: string[]
): { ok: true; proposition: PropositionIA } | { ok: false; raisons: string[] } {
	const forme = () => ({ ok: false as const, raisons: ['La proposition doit fournir un objet et un corps de texte.'] });
	if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return forme();
	const { objet, corps } = brut as Partial<PropositionIA>;
	if (!Object.hasOwn(brut, 'objet') || !Object.hasOwn(brut, 'corps') || typeof objet !== 'string' || typeof corps !== 'string') return forme();
	if (!objet.trim() || objet.length > 120 || corps.length > 1200) {
		return { ok: false, raisons: ['Longueur de la proposition invalide.'] };
	}
	if (objet === modeleSecours.objet && corps === modeleSecours.corps) return { ok: true, proposition: { objet, corps } };

	const sansBalises = corps.replaceAll(valeur, '').replaceAll(source, '');
	const raisons: string[] = [];
	if (corps.split(valeur).length !== 2 || corps.split(source).length !== 2 ||
		/[{}]/.test(normaliser(objet + sansBalises))) {
		raisons.push('Le corps doit contenir exactement les deux balises prévues.');
	}
	const fragments = [objet, ...corps.split(/\{\{(?:VALEUR|SOURCE)\}\}/g)];
	const texteNormalise = fragments.map(normaliser);
	const motsLibres = fragments.map(mots);
	if (texteNormalise.some((texte) => /\p{N}/u.test(texte)) ||
		motsLibres.some((texte) => nombresFrancais.test(texte) || nombresAnglais.test(texte)) ||
		fragments.some((texte) => nombresRomains.test(texte.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '')))) {
		raisons.push('Un nombre apparaît en dehors des balises.');
	}
	if (texteNormalise.some((texte) => adresse.test(texte))) raisons.push('Une adresse figure dans le brouillon.');
	if (motsLibres.some((texte) => instruction.test(texte))) raisons.push('Le brouillon contient des instructions.');
	if (valeursInterdites.some((interdite) => {
		const terme = mots(interdite);
		return terme && motsLibres.some((texte) => ` ${texte} `.includes(` ${terme} `));
	})) raisons.push('Une ancienne valeur figure dans le brouillon.');
	return raisons.length ? { ok: false, raisons } : { ok: true, proposition: { objet, corps } };
}

export function rendre(p: PropositionIA, ctx: ContexteCorrection): { objet: string; texte: string } {
	const affichageValeur = [ctx.valeur, ctx.unite].filter(Boolean).join(' ');
	const { titre, page, url } = ctx.source;
	const affichageSource = `« ${titre} · ${page} »`;
	const estSecours = p.objet === modeleSecours.objet && p.corps === modeleSecours.corps;
	const corps = estSecours ? `Valeur à retenir : ${valeur}\nSource : ${source}` : p.corps;
	const texte = corps
		.replace(/\{\{VALEUR\}\}[^\S\r\n]*(?=\{\{SOURCE\}\})/g, () => `${valeur} — `)
		.replace(/\{\{VALEUR\}\}|\{\{SOURCE\}\}(?:[^\S\r\n]*([.!?;:,…)]+))?[^\S\r\n]*/g,
			(balise, ponctuation: string | undefined, index: number, brouillon: string) => {
				if (balise === valeur) return affichageValeur;
				const espaceAvant = index > 0 && !/\s/.test(brouillon[index - 1]) ? ' ' : '';
				const apres = brouillon[index + balise.length];
				const suite = apres && !/[\r\n]/.test(apres);
				const lien = url ? `\n${url}${suite ? '\n' : ''}` : suite ? ' ' : '';
				return `${espaceAvant}${affichageSource}${ponctuation ?? ''}${lien}`;
			});
	return { objet: estSecours ? `Mise à jour · ${ctx.sujet}` : p.objet, texte };
}

export function secours(_ctx: ContexteCorrection): PropositionIA {
	return { ...modeleSecours };
}
