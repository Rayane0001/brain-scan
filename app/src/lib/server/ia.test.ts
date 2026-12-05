import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { agir, PanneIA, rediger, router } from './ia.ts';
import { autoriser } from './limite.ts';

const faits = [
	{ id: 'F-a', sujet: 'Plafond repas' },
	{ id: 'F-b', sujet: 'Jours de télétravail' }
];

// A stand-in for the SDK client: no network, the test decides what the model "answers".
const faux = (reponse: object | Error) =>
	({
		messages: {
			parse: async () => {
				if (reponse instanceof Error) throw reponse;
				return { stop_reason: 'end_turn', usage: { input_tokens: 40, output_tokens: 2 }, ...reponse };
			}
		}
	}) as unknown as Anthropic;

describe('router', () => {
	it('returns the fact the model points to, and what the call cost', async () => {
		expect(await router(faux({ parsed_output: { fait: 'F-b' } }), 'combien de jours chez moi ?', faits)).toEqual({ fait: 'F-b', jetons: 42 });
	});

	it('returns null when the model finds no matching fact', async () => {
		expect(await router(faux({ parsed_output: { fait: 'aucun' } }), 'quelle heure est-il ?', faits)).toEqual({ fait: null, jetons: 42 });
	});

	it('refuses an identifier that is not in the brain', async () => {
		await expect(router(faux({ parsed_output: { fait: 'F-inventé' } }), 'x', faits)).rejects.toThrow(PanneIA);
	});

	it('turns a refusal or an unreadable answer into a failure the screen can show', async () => {
		await expect(router(faux({ stop_reason: 'refusal', parsed_output: null }), 'x', faits)).rejects.toThrow(/refusé/);
		await expect(router(faux({ parsed_output: null }), 'x', faits)).rejects.toThrow(/illisible/);
	});

	it('turns a network failure into a failure the screen can show', async () => {
		const coupure = new Anthropic.APIConnectionError({ message: 'réseau coupé' });
		await expect(router(faux(coupure), 'x', faits)).rejects.toThrow(/injoignable/);
	});
});

describe('rediger', () => {
	it('returns the reworded passage, trimmed', async () => {
		const passage = { texte: '20 € par repas', ancienne: '20', nouvelle: '28', unite: '€' };
		expect(await rediger(faux({ parsed_output: { texte: ' 28 € par repas \n' } }), passage)).toBe('28 € par repas');
	});
});

describe('autoriser', () => {
	it('stops a caller after 8 requests in a minute, then lets it back in', () => {
		const debut = 1_000_000;
		for (let i = 0; i < 8; i++) expect(autoriser('test', debut + i)).toBe(true);
		expect(autoriser('test', debut + 10)).toBe(false);
		expect(autoriser('autre', debut + 10)).toBe(true);
		expect(autoriser('test', debut + 61_000)).toBe(true);
	});
});

// The model's turns, scripted: each call goes through the tool the runner would call, with its schema check.
type Outil = { name: string; parse: (x: unknown) => unknown; run: (x: unknown) => Promise<string> | string };
const agent = (appels: [string, object][], texte = 'Résumé.') =>
	({
		beta: {
			messages: {
				toolRunner: ({ tools }: { tools: Outil[] }) => ({
					runUntilDone: async () => {
						const resultats: string[] = [];
						for (const [nom, entree] of appels) {
							const outil = tools.find((t) => t.name === nom)!;
							resultats.push(await Promise.resolve().then(() => outil.run(outil.parse(entree))).catch((e: Error) => `erreur : ${e.message}`));
						}
						return { stop_reason: 'end_turn', content: [{ type: 'text', text: texte }], resultats };
					}
				})
			}
		}
	}) as unknown as Anthropic;

describe('agir', () => {
	it('reads, then keeps only the proposals the engine accepts', async () => {
		const { texte, propositions } = await agir(
			agent([
				['rechercher', { texte: 'repas' }],
				['inspecter', { id: 'F-plafond-repas' }],
				['proposer_choix', { fait: 'F-plafond-repas', valeur: '28', raison: 'page la plus récente' }],
				['proposer_choix', { fait: 'F-plafond-repas', valeur: '25', raison: 'inventé' }],
				['proposer_suppression', { noeud: 'F-plafond-repas', raison: 'x' }],
				['proposer_lien', { source: 'E-rh', cible: 'P-remboursement', raison: 'les RH valident' }],
				['proposer_retrait_lien', { source: 'F-plafond-repas', cible: 'S-frais-politique', raison: 'x' }]
			]),
			'tranche le repas',
			donnees
		);
		expect(texte).toBe('Résumé.');
		expect(propositions).toEqual([
			{ type: 'choix', fait: 'F-plafond-repas', valeur: '28', raison: 'page la plus récente' },
			{ type: 'lien', source: 'E-rh', cible: 'P-remboursement', raison: 'les RH valident' }
		]);
	});

	it('turns a refusal into a failure the screen can show', async () => {
		const refuse = { beta: { messages: { toolRunner: () => ({ runUntilDone: async () => ({ stop_reason: 'refusal', content: [] }) }) } } };
		await expect(agir(refuse as unknown as Anthropic, 'x', donnees)).rejects.toThrow(/refusé/);
	});
});
