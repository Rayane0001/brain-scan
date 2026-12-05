import { expect, it } from 'vitest';
import { analyserImpact, appliquer, indexerRecus, progression, versTrace } from './index.ts';
import { donnees } from '../donnees';
import type { ActionRappel, Correction, EtatCorrection, PropositionCorrection, RegistreRappel, Resolution } from './types.ts';

const t = '2026-12-05T13:00:00Z';
const resolution: Resolution = {
	fait: 'F-plafond-repas', valeur: '28', par: 'finance', decideLe: '2026-12-05', nature: 'correction',
	effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
};
const index = indexerRecus(donnees.recus.map((r) => versTrace(r, 'synthetique')));
const vide: RegistreRappel = { incidents: {}, journal: [] };
const proposition: PropositionCorrection = { objet: 'Correction', texte: '28 €', mode: 'secours' };
const ouvrir = (decision: Resolution): ActionRappel =>
	({ type: 'ouvrir', resolution: decision, impact: analyserImpact(donnees, decision, index, new Set()) });
function accepter(reg: RegistreRappel, action: ActionRappel) {
	const resultat = appliquer(reg, action, t);
	if ('refus' in resultat) throw new Error(resultat.refus);
	return resultat.registre;
}
const initial = accepter(vide, ouvrir(resolution));
const [incident] = Object.values(initial.incidents);
const corrections = Object.values(incident.corrections);
const personne = corrections.find((c) => c.cible.type === 'personne')!;
const page = corrections.find((c) => c.cible.type === 'page')!;
const soumettre = (id: string): ActionRappel => ({ type: 'proposer', id, proposition });

it('crée une correction par page et par destinataire unique, avec un journal immuable', () => {
	const personnes = corrections.flatMap((c) => c.cible.type === 'personne' ? [c.cible.destinataire] : []);
	expect(personnes).toEqual(incident.impact.destinataires);
	expect(new Set(personnes).size).toBe(personnes.length);
	expect(appliquer(initial, ouvrir(resolution), t)).toHaveProperty('refus');
	const propose = accepter(initial, soumettre(page.id));
	expect(vide).toEqual({ incidents: {}, journal: [] });
	expect(initial.incidents[incident.id].corrections[page.id].etat).toBe('a_rediger');
	expect(propose.journal).toEqual([
		{ t, type: 'ouvrir', incident: incident.id, correction: null, version: 1 },
		{ t, type: 'proposer', incident: incident.id, correction: page.id, version: 1 }
	]);
	expect(propose.incidents[incident.id].corrections[page.id].journal).toEqual(propose.journal.slice(1));
});

const etats: EtatCorrection[] = [
	'a_rediger', 'proposee', 'approuvee', 'envoyee_simulee', 'rejetee', 'revue_manuelle', 'obsolete'
];

for (const cible of [personne, page]) {
	const id = cible.id;
	const transitions: { action: ActionRappel; depuis: EtatCorrection[]; vers: EtatCorrection }[] = [
		{ action: soumettre(id), depuis: ['a_rediger', 'revue_manuelle'], vers: 'proposee' },
		{ action: { type: 'approuver', id, version: 1 }, depuis: ['proposee'], vers: 'approuvee' },
		{ action: { type: 'envoyer', id }, depuis: cible === personne ? ['approuvee'] : [], vers: 'envoyee_simulee' },
		{ action: { type: 'rejeter', id, motif: 'À vérifier' }, depuis: cible === personne
			? ['a_rediger', 'proposee', 'approuvee', 'revue_manuelle'] : ['a_rediger', 'proposee', 'revue_manuelle'], vers: 'rejetee' },
		{ action: { type: 'revue', id }, depuis: cible === personne
			? ['a_rediger', 'proposee', 'approuvee'] : ['a_rediger', 'proposee'], vers: 'revue_manuelle' }
	];
	it.each(transitions.flatMap(({ action, depuis, vers }) => etats.map((etat) => ({
		action, etat, attendu: depuis.includes(etat) ? vers : 'refus'
	}))))(`${cible.cible.type} : $action.type depuis $etat → $attendu`, ({ action, etat, attendu }) => {
		const correction: Correction = { ...cible, etat, proposition };
		const entree = { ...incident, corrections: { ...incident.corrections, [id]: correction } };
		const reg = { ...initial, incidents: { [entree.id]: entree } };
		const resultat = appliquer(reg, action, t);
		if (attendu === 'refus') expect(resultat).toHaveProperty('refus');
		else expect(resultat).toHaveProperty(['registre', 'incidents', incident.id, 'corrections', id, 'etat'], attendu);
	});
}

it('approuve en lot seulement les propositions valides de la version courante', () => {
	const reg = accepter(initial, soumettre(page.id));
	const sansTexte = { ...personne, etat: 'proposee' as const, proposition: null };
	const i = reg.incidents[incident.id];
	const invalide = { ...reg, incidents: { [i.id]: { ...i, corrections: { ...i.corrections, [personne.id]: sansTexte } } } };
	const lot = { type: 'approuverTout', incident: i.id, version: 1 } as const;
	expect(appliquer(reg, { ...lot, version: 2 }, t)).toHaveProperty('refus');
	expect(appliquer(invalide, { type: 'approuver', id: personne.id, version: 1 }, t)).toHaveProperty('refus');
	const apres = accepter(invalide, lot).incidents[i.id];
	expect(apres.corrections[page.id].etat).toBe('approuvee');
	expect(apres.corrections[personne.id].etat).toBe('proposee');
	expect(progression(apres)).toMatchObject({ approuvee: 1, proposee: 1, a_rediger: corrections.length - 2 });
});

it('refuse une autre instance et les identifiants absents', () => {
	expect(appliquer(initial, soumettre('toString'), t)).toHaveProperty('refus');
	const reg = accepter(initial, soumettre(personne.id));
	for (const [version, incident] of [[2, undefined], [1, 'autre']] as const) {
		expect(appliquer(reg, { type: 'approuver', id: personne.id, version, incident }, t)).toHaveProperty('refus');
	}
});

it('simule une seule livraison et conserve les anciennes versions quand le fait est retranché', () => {
	let reg = accepter(initial, soumettre(personne.id));
	reg = accepter(reg, { type: 'approuver', id: personne.id, version: 1 });
	reg = accepter(reg, { type: 'envoyer', id: personne.id });
	expect(appliquer(reg, { type: 'envoyer', id: personne.id }, t)).toHaveProperty('refus');
	const remplace = accepter(reg, ouvrir({ ...resolution, valeur: '20', version: 2 }));
	const ancien = remplace.incidents[incident.id];
	expect(ancien.statut).toBe('clos');
	expect(progression(ancien)).toMatchObject({ envoyee_simulee: 1, obsolete: corrections.length - 1 });
	expect(Object.values(remplace.incidents).find((i) => i.version === 2)).toMatchObject({ statut: 'ouvert' });
	expect(appliquer(remplace, { type: 'approuver', id: page.id, version: 1 }, t)).toHaveProperty('refus');

	const autre = accepter(remplace, ouvrir({ ...resolution, fait: 'F-teletravail', valeur: '3' }));
	expect(Object.values(autre.incidents).filter((i) => i.statut === 'ouvert').map((i) => i.fait))
		.toEqual(['F-plafond-repas', 'F-teletravail']);
});

it('exige de traiter les étapes restantes avant la clôture', () => {
	const clore = { type: 'clore', incident: incident.id } as const;
	expect(appliquer(initial, clore, t)).toHaveProperty('refus');
	const enRevue = accepter(initial, { type: 'revue', id: page.id });
	expect(appliquer(enRevue, clore, t)).toHaveProperty('refus');
	const traite = corrections.reduce((reg, c) => accepter(reg, { type: 'rejeter', id: c.id, motif: 'Revue terminée' }), enRevue);
	const clos = accepter(traite, clore);
	expect(clos.incidents[incident.id].statut).toBe('clos');
	expect(appliquer(clos, clore, t)).toHaveProperty('refus');
});

it('laisse les reçus incertains en revue sans les transformer en propositions automatiques', () => {
	const reg = accepter(vide, ouvrir({ ...resolution, nature: 'changement' }));
	const [i] = Object.values(reg.incidents);
	const revue = Object.values(i.corrections).find((c) => c.cible.type === 'personne')!;
	expect(revue.etat).toBe('revue_manuelle');
	expect(appliquer(reg, soumettre(revue.id), t)).toHaveProperty('refus');
});

it('regroupe les réponses erronées d’un destinataire dans une seule correction', () => {
	const [premier, suivant] = incident.impact.recus.filter((r) => r.classement === 'errone').map((r) => r.recu);
	const index = indexerRecus([premier, { ...suivant, destinataire: premier.destinataire }]);
	const impact = analyserImpact(donnees, resolution, index, new Set());
	const reg = accepter(vide, { type: 'ouvrir', resolution, impact });
	const [i] = Object.values(reg.incidents);
	const personnes = Object.values(i.corrections).filter((c) => c.cible.type === 'personne');
	expect(personnes.map((c) => c.cible)).toEqual([
		{ type: 'personne', destinataire: premier.destinataire, recus: [premier.id, suivant.id] }
	]);
});

it('envoie une page dont la section a disparu en revue manuelle', () => {
	const donneesIncompletes = { ...donnees, sections: donnees.sections.filter((s) => s.id !== 'S-frais-faq') };
	const impact = analyserImpact(donneesIncompletes, resolution, index, new Set());
	const reg = accepter(vide, { type: 'ouvrir', resolution, impact });
	const [i] = Object.values(reg.incidents);
	const page = Object.values(i.corrections).find((c) => c.cible.type === 'page' && c.cible.section === 'S-frais-faq')!;
	expect(page.etat).toBe('revue_manuelle');
	expect(appliquer(reg, soumettre(page.id), t)).toHaveProperty('refus');
});

it('accepte une proposition valide sans verdict fourni par l’appelant', () => {
	expect(appliquer(initial, soumettre(personne.id), t)).toHaveProperty(['registre', 'incidents', incident.id, 'corrections', personne.id, 'etat'], 'proposee');
});

it.each([
	['objet vide', { objet: '  ' }],
	['texte vide', { texte: '' }],
	['mode inconnu', { mode: 'inconnu' }],
	['objet trop long', { objet: 'x'.repeat(241) }],
	['texte trop long', { texte: 'x'.repeat(4097) }]
])('refuse une proposition dont la forme est invalide (%s)', (_, champs) => {
	const action = { type: 'proposer', id: personne.id, proposition: { ...proposition, ...champs } } as ActionRappel;
	expect(appliquer(initial, action, t)).toHaveProperty('refus');
});
