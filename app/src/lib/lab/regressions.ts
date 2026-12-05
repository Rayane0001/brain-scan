import { enConflit, trancher } from '@brainscan/moteur/moteur.ts';
import {
	analyserImpact, indexerRecus, instantaneReponses, secours, validerProposition, verifierApresResolution,
	type ContexteCorrection, type Impact, type RecuTrace, type Resolution, type ResultatVerification
} from '@brainscan/moteur/rappel/index.ts';
import type { Corpus } from './scenario.ts';

// Fixed scenarios. Every `attendu` is written by hand: never computed by the function under test.

const corpus: Corpus = {
	faits: [{
		id: 'repas', sujet: 'Plafond repas', unite: '€', verite: null, tranche_par: null,
		enonces: [{ section: 'guide', valeur: '20', citation: '20 € par repas' }, { section: 'regle', valeur: '28', citation: '28 € par repas' }]
	}],
	sections: [
		{ id: 'guide', page: 'Guide', titre: 'Frais', commit: 'a', url: '', texte: '20 € par repas' },
		{ id: 'regle', page: 'Politique', titre: 'Plafonds', commit: 'b', url: '', texte: '28 € par repas' }
	]
};
const correction: Resolution = {
	fait: 'repas', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
};
const changement: Resolution = { ...correction, nature: 'changement', effetLe: '2026-09-01', valeurPrecedente: '20' };
const recu = (id: string, valeur: string, destinataire: string, date: string): RecuTrace => ({
	id, question: 'Plafond repas ?', fait: 'repas', valeur_donnee: valeur, section: valeur === '28' ? 'regle' : 'guide',
	destinataire, date, via: 'lab', origine: 'synthetique', commit: valeur === '28' ? 'b' : 'a'
});
const ctx: ContexteCorrection = {
	cible: 'personne', sujet: 'Plafond repas', valeur: '28', unite: '€', citation: '28 € par repas',
	source: { titre: 'Plafonds', page: 'Politique', url: '' }, nature: 'correction', effetLe: null
};

const ordre = ['errone', 'perime', 'exception', 'incertain', 'juste', 'deja_corrige', 'invalide', 'doublons'] as const;
/** Formats the obtained impact; the expected strings below are written in the same shape by hand. */
const resumer = (i: Impact) =>
	[...ordre.filter((c) => i.compteurs[c] > 0).map((c) => `${c} ${i.compteurs[c]}`), `destinataires ${i.destinataires.length}`].join(' · ');
const impact = (r: Resolution, recus: RecuTrace[], deja: string[] = []) =>
	resumer(analyserImpact(corpus, r, indexerRecus(recus), new Set(deja)));
const verdict = (brut: unknown) => validerProposition(brut, ctx, ['20']).ok ? 'acceptée' : 'refusée';
const bilan = (r: ResultatVerification[]) => `${r.filter((x) => x.ok).length}/${r.length} ok`;

export type Regression = { nom: string; attendu: string; explication: string; executer: () => string };

export const regressions: Regression[] = [
	{
		nom: 'Correction : erreurs et destinataires uniques',
		attendu: 'errone 3 · juste 1 · destinataires 2',
		explication: 'Deux reçus faux pour la même personne ne font qu’un destinataire.',
		executer: () => impact(correction, [
			recu('a', '20', 'alice', '2026-12-01'), recu('b', '20', 'alice', '2026-12-02'),
			recu('c', '28', 'bob', '2026-12-02'), recu('d', '20', 'chloe', '2026-12-03')
		])
	},
	{
		nom: 'Changement : périmé avant la date d’effet, erroné le jour même',
		attendu: 'errone 1 · perime 1 · juste 1 · destinataires 1',
		explication: 'Avant l’effet l’ancienne valeur était juste ; le jour de l’effet compte comme après.',
		executer: () => impact(changement, [
			recu('a', '20', 'alice', '2026-08-15'), recu('b', '20', 'bob', '2026-09-01'), recu('c', '28', 'chloe', '2026-09-10')
		])
	},
	{
		nom: 'Changement sans preuve de la valeur précédente',
		attendu: 'incertain 2 · destinataires 0',
		explication: 'Sans valeur précédente attestée, rien n’est corrigé automatiquement.',
		executer: () => impact({ ...changement, valeurPrecedente: null }, [
			recu('a', '20', 'alice', '2026-08-15'), recu('b', '28', 'bob', '2026-09-10')
		])
	},
	{
		nom: 'Exception approuvée préservée',
		attendu: 'errone 1 · exception 1 · destinataires 1',
		explication: 'L’exception couvre alice avec 20, pas bob.',
		executer: () => impact({ ...correction, exceptions: [{ destinataire: 'alice', valeur: '20', motif: 'accord' }] }, [
			recu('a', '20', 'alice', '2026-12-01'), recu('b', '20', 'bob', '2026-12-01')
		])
	},
	{
		nom: 'Déjà corrigé : réponse juste ultérieure ou correction livrée',
		attendu: 'juste 1 · deja_corrige 2 · destinataires 0',
		explication: 'alice a reçu 28 ensuite ; la correction de bob est déjà livrée pour cette version.',
		executer: () => impact(correction, [
			recu('a', '20', 'alice', '2026-12-01'), recu('b', '28', 'alice', '2026-12-03'), recu('c', '20', 'bob', '2026-12-01')
		], ['c'])
	},
	{
		nom: 'Doublons : même identifiant et même contenu',
		attendu: 'errone 1 · doublons 2 · destinataires 1',
		explication: 'Une répétition d’identifiant et une copie de contenu ne comptent qu’une fois.',
		executer: () => {
			const a = recu('a', '20', 'alice', '2026-12-01');
			return impact(correction, [a, { ...a }, { ...a, id: 'copie' }]);
		}
	},
	{
		nom: 'Brouillon IA hostile (« 280 ») refusé',
		attendu: 'refusée',
		explication: 'Aucun nombre hors des balises : un montant inventé ne passe pas.',
		executer: () => verdict({ objet: 'Mise à jour', corps: 'Plafond {{VALEUR}}, soit 280 par mois. {{SOURCE}}' })
	},
	{
		nom: 'Brouillon de secours accepté',
		attendu: 'acceptée',
		explication: 'Le modèle de secours est valide par construction.',
		executer: () => verdict(secours(ctx))
	}
];

export type LigneRegression = { nom: string; attendu: string; obtenu: string; ok: boolean; explication: string };

export function executerRegressions(cerveau: Corpus): LigneRegression[] {
	const total = cerveau.faits.length + 1;
	const verification = {
		nom: 'Vérification après décision sur le cerveau publié',
		attendu: `${total}/${total} ok`,
		explication: 'Fait décidé, autres réponses inchangées et nouveau reçu.',
		executer: () => {
			const fait = cerveau.faits.find(enConflit);
			if (!fait) throw new Error('Aucun fait public en conflit.');
			const valeur = fait.enonces[0].valeur;
			const decision = { ...correction, fait: fait.id, valeur };
			const avant = instantaneReponses(cerveau.faits, cerveau.sections);
			const faits = cerveau.faits.map((f) => f.id === fait.id ? trancher(f, valeur, 'finance', []).fait : f);
			return bilan(verifierApresResolution(cerveau, faits, decision, avant));
		}
	};
	return [...regressions, verification].map(({ nom, attendu, explication, executer }) => {
		let obtenu: string;
		try {
			obtenu = executer();
		} catch (e) {
			obtenu = `Erreur : ${e instanceof Error ? e.message : String(e)}`;
		}
		return { nom, attendu, obtenu, ok: obtenu === attendu, explication };
	});
}
