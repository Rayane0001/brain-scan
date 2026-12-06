import type { Classement } from '../types.ts';
import { nombresDe, normaliser, signauxTexte } from './controles.ts';
import type { ContexteRapport } from './preuves.ts';

export type Hypothese = { texte: string; preuves: string[]; manquant: string; verification: string };
export type TypeAction =
	| 'revoir_source' | 'corriger_document' | 'corriger_destinataire' | 'examiner_incertain' | 'verifier_assistant' | 'revoir_dependance';
export type ActionPlan = { type: TypeAction; cible: string; raison: string };
export type RapportIncident = {
	resume: string;
	explication: string;
	hypotheses: Hypothese[];
	plan: ActionPlan[];
	prevention: { texte: string; preuves: string[] }[];
};

/** Which refs each action may target: a document fix aims at a section, never at a receipt. */
const CIBLES: Record<TypeAction, readonly string[]> = {
	revoir_source: ['section'],
	corriger_document: ['section'],
	corriger_destinataire: ['groupe', 'recu'],
	examiner_incertain: ['groupe', 'recu'],
	verifier_assistant: ['assistant'],
	revoir_dependance: ['dependance', 'fait']
};
const LIMITES = { resume: 400, explication: 1500, texte: 400, court: 300, hypotheses: 5, plan: 10, prevention: 5, preuves: 8 };
// A hypothesis must read as one; certainty words turn it into an unverified conclusion.
const PRUDENCE = /\b(?:pourrai(?:t|en)t?|aurai(?:en)?t|serai(?:en)?t|peut-etre|possible(?:ment)?|semble(?:nt)?|probablement|eventuellement|il se peut)\b/;
const CERTITUDE = /\b(?:certainement|sans aucun doute|a coup sur|est la cause|en est la cause|prouve|demontre)\b/;
// Accomplished actions: the model only drafts, humans approve, sending is simulated. A negated form (« n’a pas été envoyé ») claims nothing.
const ACCOMPLI = /(?<!\bn(?:e\s|['’])(?:[a-z]+\s){0,3})\b(?:a|ont|avons|ai|avez|est|sont|ete|etait|etaient)\s+(?:deja\s+|bien\s+)?(?:ete\s+)?(?:envoye|approuve|modifie|corrige|notifie|publie|supprime|mise?s? a jour|applique|valide)e?s?\b|\b(?:c'est fait|c’est fait)\b/;
// A count spelled out is the same number: « trois reçus » is checked as « 3 reçus ». A compound (« dix-sept », « deux cents ») stays words, and stays refused.
const EN_LETTRES: Record<string, string> = { zero: '0', deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10' };
const COMPOSANT = 'cents?|milles?|millions?|milliards?|vingts?|trente|quarante|cinquante|soixante|septante|huitante|octante|nonante|onze|douze|treize|quatorze|quinze|seize';
const SEUL = new RegExp(String.raw`(?<![\p{L}\p{N}-])(?<!(?:${COMPOSANT})\s)(?:${Object.keys(EN_LETTRES).join('|')})(?![\p{L}\p{N}-]|\s(?:${COMPOSANT})\b)`, 'gu');
const lettresEnChiffres = (texte: string) => normaliser(texte).replace(SEUL, (mot) => EN_LETTRES[mot]);

type Verdict = { ok: true; rapport: RapportIncident } | { ok: false; raisons: string[] };

const estObjet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const clesExactes = (v: Record<string, unknown>, cles: string[]) =>
	Object.keys(v).length === cles.length && cles.every((c) => Object.hasOwn(v, c));
// The reason says by how much: it is shown to the reader and fed back to the model for its one repair pass.
const trop = (nom: string, v: unknown, max: number) =>
	typeof v === 'string' && v.length > max ? `${nom} trop long : ${v.length} caractères, ${max} au plus.` : `${nom} absent.`;
const texte = (v: unknown, max: number, vide = false): v is string => typeof v === 'string' && v.length <= max && (vide || !!v.trim());
const refs = (v: unknown): v is string[] =>
	Array.isArray(v) && v.length <= LIMITES.preuves && v.every((r) => typeof r === 'string' && r.length <= 200);

/** Shape first: a malformed report is rejected before any content rule runs. */
function lireForme(brut: unknown): RapportIncident | string {
	if (!estObjet(brut) || !clesExactes(brut, ['resume', 'explication', 'hypotheses', 'plan', 'prevention'])) {
		return 'Le rapport doit contenir exactement resume, explication, hypotheses, plan et prevention.';
	}
	const { resume, explication, hypotheses, plan, prevention } = brut;
	if (!texte(resume, LIMITES.resume)) return trop('Résumé', resume, LIMITES.resume);
	if (!texte(explication, LIMITES.explication)) return trop('Explication', explication, LIMITES.explication);
	const long = Array.isArray(hypotheses) && hypotheses.find((h) => estObjet(h) && typeof h.texte === 'string' && h.texte.length > LIMITES.texte);
	if (long) return trop('Texte d’une hypothèse', long.texte, LIMITES.texte);
	if (!Array.isArray(hypotheses) || hypotheses.length > LIMITES.hypotheses || !hypotheses.every((h) =>
		estObjet(h) && clesExactes(h, ['texte', 'preuves', 'manquant', 'verification']) && texte(h.texte, LIMITES.texte) &&
		refs(h.preuves) && texte(h.manquant, LIMITES.court) && texte(h.verification, LIMITES.court))) return 'Hypothèses mal formées.';
	if (!Array.isArray(plan) || plan.length > LIMITES.plan || !plan.every((a) =>
		estObjet(a) && clesExactes(a, ['type', 'cible', 'raison']) && typeof a.type === 'string' &&
		typeof a.cible === 'string' && texte(a.raison, LIMITES.court))) return 'Plan mal formé.';
	if (!Array.isArray(prevention) || prevention.length > LIMITES.prevention || !prevention.every((p) =>
		estObjet(p) && clesExactes(p, ['texte', 'preuves']) && texte(p.texte, LIMITES.court) && refs(p.preuves))) {
		return 'Recommandations de prévention mal formées.';
	}
	return brut as RapportIncident;
}

export function validerRapport(brut: unknown, ctx: ContexteRapport): Verdict {
	const rapport = lireForme(brut);
	if (typeof rapport === 'string') return { ok: false, raisons: [rapport] };
	const raisons = new Set<string>();
	const connues = new Set(ctx.refs.map((r) => r.ref));

	const citees = [...rapport.hypotheses.flatMap((h) => h.preuves), ...rapport.prevention.flatMap((p) => p.preuves), ...rapport.plan.map((a) => a.cible)];
	if (citees.some((r) => !connues.has(r))) raisons.add('Une référence citée n’existe pas dans les preuves de l’incident.');
	if (rapport.hypotheses.some((h) => h.preuves.length === 0) || rapport.prevention.some((p) => p.preuves.length === 0)) {
		raisons.add('Chaque hypothèse et recommandation doit citer au moins une preuve.');
	}
	if (rapport.hypotheses.some((h) => !PRUDENCE.test(normaliser(h.texte)) || CERTITUDE.test(normaliser(h.texte)))) {
		raisons.add('Une hypothèse est présentée comme une conclusion vérifiée.');
	}
	for (const action of rapport.plan) {
		if (!Object.hasOwn(CIBLES, action.type)) raisons.add(`Type d’action inconnu : ${action.type.slice(0, 40)}`);
		else if (!CIBLES[action.type as TypeAction].includes(action.cible.split(':')[0])) raisons.add('Une action vise une cible d’un autre genre.');
	}

	const textes = [
		rapport.resume, rapport.explication,
		...rapport.hypotheses.flatMap((h) => [h.texte, h.manquant, h.verification]),
		...rapport.plan.map((a) => a.raison), ...rapport.prevention.map((p) => p.texte)
	];
	const autorises = new Set(ctx.nombresAutorises);
	const inconnus = nombresDe(...textes.map(lettresEnChiffres)).filter((n) => !autorises.has(n));
	if (inconnus.length) raisons.add(`Un nombre absent des données de l’incident apparaît : ${inconnus.slice(0, 5).join(', ')}.`);
	const signaux = signauxTexte(textes.join('\n'));
	if (signaux.adresse) raisons.add('Une adresse web ou e-mail figure dans le rapport.');
	if (signaux.instruction) raisons.add('Le rapport contient des instructions.');
	const accompli = textes.map((t) => normaliser(t).replace(/\s+/g, ' ').match(ACCOMPLI)?.[0]).find(Boolean);
	if (accompli) raisons.add(`Le rapport affirme qu’une action a été exécutée : « ${accompli} ».`);
	return raisons.size ? { ok: false, raisons: [...raisons] } : { ok: true, rapport };
}

const LIBELLES: Record<Classement, string> = {
	errone: 'erronées', perime: 'périmées', exception: 'sous exception', incertain: 'incertaines',
	juste: 'justes', deja_corrige: 'déjà corrigées', invalide: 'invalides'
};
const liste = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} et ${xs.at(-1)}`;

/** Always valid by construction (checked by tests on several corpora): fallback and demo mode. */
export function rapportDeterministe(ctx: ContexteRapport): RapportIncident {
	const { fait, decision, compteurs } = ctx;
	const unite = fait.unite ? ` ${fait.unite}` : '';
	const valeur = `${decision.valeur}${unite}`;
	const divergentes = ctx.sources.filter((s) => !s.decidee);
	const reference = ctx.sources.find((s) => s.decidee && s.connue);
	const groupe = (c: Classement) => ctx.groupes.find((g) => g.classement === c);

	const resume = decision.autresValeurs.length
		? `Les sources divergent sur « ${fait.sujet} » (${liste([decision.valeur, ...decision.autresValeurs].map((v) => `${v}${unite}`))}). La valeur décidée est ${valeur}.`
		: `La valeur décidée pour « ${fait.sujet} » est ${valeur}.`;
	const repartition = ctx.groupes.map((g) => `${LIBELLES[g.classement]} : ${g.total}`);
	const explication = [
		decision.nature === 'changement'
			? `La règle change à compter du ${decision.effetLe ?? 'jour indiqué'} : avant cette date, l’ancienne valeur pouvait être juste.`
			: 'La valeur décidée est considérée comme la bonne depuis toujours : les autres pages se trompaient.',
		divergentes.length ? `Pages qui énoncent une autre valeur : ${liste(divergentes.slice(0, 4).map((s) => `« ${s.page} » (${s.valeur}${unite})`))}.` : 'Aucune page n’énonce une autre valeur.',
		ctx.totaux.recus
			? `Réponses tracées : ${ctx.totaux.recus} (${repartition.join(', ')}). Destinataires à recontacter : ${ctx.totaux.destinataires}.`
			: 'Aucune réponse tracée ne porte sur ce fait.',
		compteurs.incertain || compteurs.invalide
			? 'Certaines réponses ne peuvent pas être classées avec certitude : elles attendent une revue humaine.'
			: '',
		ctx.totaux.recus || divergentes.length ? '' : 'Les éléments disponibles ne suffisent pas à formuler une hypothèse sur l’origine de la divergence.'
	].filter(Boolean).join(' ');

	const hypotheses: Hypothese[] = divergentes.slice(0, 3).map((s) => ({
		texte: `Hypothèse : la page « ${s.page} » pourrait être une copie qui n’a pas suivi la valeur décidée.`,
		preuves: [s.ref, fait.ref],
		manquant: 'L’historique des modifications de cette page.',
		verification: reference ? `Comparer ses versions avec « ${reference.page} ».` : 'Comparer ses versions avec la source de référence.'
	}));
	const fautifs = ctx.assistants.filter((a) => a.parClassement.errone);
	if (fautifs.length) {
		hypotheses.push({
			texte: `Hypothèse : ${liste(fautifs.slice(0, 3).map((a) => `l’assistant « ${a.via} »`))} ${fautifs.length > 1 ? 'pourraient' : 'pourrait'} s’appuyer sur une page divergente ou un index ancien.`,
			preuves: fautifs.slice(0, 3).map((a) => a.ref),
			manquant: 'La version des sources indexées au moment des réponses.',
			verification: 'Reposer la question à l’assistant et comparer la source citée.'
		});
	}

	const plan: ActionPlan[] = [
		...(reference ? [{ type: 'revoir_source' as const, cible: reference.ref, raison: 'Confirmer que la page de référence énonce bien la valeur décidée.' }] : []),
		...divergentes.filter((s) => s.connue).map((s) => ({ type: 'corriger_document' as const, cible: s.ref, raison: `Préparer la correction de « ${s.page} ».` })),
		...(groupe('errone') ? [{ type: 'corriger_destinataire' as const, cible: 'groupe:errone', raison: 'Préparer un message pour chaque destinataire d’une valeur erronée.' }] : []),
		...ctx.recus.filter((r) => r.classement !== 'errone').slice(0, 3).map((r) => ({ type: 'examiner_incertain' as const, cible: r.ref, raison: 'Établir la règle applicable à la date de cette réponse.' })),
		...fautifs.slice(0, 2).map((a) => ({ type: 'verifier_assistant' as const, cible: a.ref, raison: 'Vérifier les sources consultées par cet assistant.' })),
		...ctx.dependances.slice(0, 2).map((d) => ({ type: 'revoir_dependance' as const, cible: d.ref, raison: `Vérifier si « ${d.libelle} » reprend cette valeur.` }))
	].slice(0, LIMITES.plan);

	const prevention = [
		...(divergentes.length ? [{ texte: `Ajouter un test de cohérence entre les pages qui énoncent « ${fait.sujet} ».`, preuves: [fait.ref, ...ctx.sources.slice(0, 4).map((s) => s.ref)] }] : []),
		...(reference ? [{ texte: `Désigner « ${reference.page} » comme page de référence et y renvoyer les copies.`, preuves: [reference.ref] }] : []),
		...(ctx.dependances.length ? [{ texte: 'Revoir les dépendances de ce fait lors de chaque changement de règle.', preuves: ctx.dependances.slice(0, 4).map((d) => d.ref) }] : [])
	];
	return { resume, explication, hypotheses: hypotheses.slice(0, LIMITES.hypotheses), plan, prevention };
}
