import { describe, expect, it } from 'vitest';
import { donnees } from '@brainscan/moteur/donnees.ts';
import { resumePourAgent } from '@brainscan/moteur/rappel/index.ts';
import { autreCorpus, decision, incident, recusAutre } from '@brainscan/moteur/rappel/intelligence/fixtures.test-utils.ts';
import { agir, creerClient, PanneIA, rediger, router, type Client } from './ia.ts';
import { autoriser } from './limite.ts';

const faits = [
	{ id: 'F-a', sujet: 'Plafond repas', enonces: [{ section: 'S-1', valeur: '28', citation: '28 €' }] },
	{ id: 'F-b', sujet: 'Jours de télétravail', enonces: [] }
];
const sections = [{ id: 'S-1', page: 'Règlement', titre: '3.6 Frais' }];

// A stand-in for the model: no network, the test decides what it "answers".
const faux =
	(reponse: { parsed_output?: object | null; refusal?: string }): Client =>
	async () => ({
		usage: { total_tokens: 42 },
		choices: [{ message: { role: 'assistant', content: reponse.parsed_output ? JSON.stringify(reponse.parsed_output) : null, refusal: reponse.refusal } }]
	});

describe('router', () => {
	it('returns the fact the model points to, and what the call cost', async () => {
		expect(await router(faux({ parsed_output: { fait: 'F-b' } }), 'combien de jours chez moi ?', faits, sections)).toEqual({ fait: 'F-b', jetons: 42 });
	});

	it('tells the model where each fact is stated, so a question can name an article', async () => {
		let lu = '';
		const espion: Client = async (corps) => {
			lu = JSON.stringify(corps);
			return { usage: { total_tokens: 1 }, choices: [{ message: { role: 'assistant', content: '{"fait":"F-a"}' } }] };
		};
		await router(espion, 'c quoi le règlement 3.6 ?', faits, sections);
		expect(lu).toContain('F-a : Plafond repas [Règlement · 3.6 Frais]');
	});

	it('returns null when the model finds no matching fact', async () => {
		expect(await router(faux({ parsed_output: { fait: 'aucun' } }), 'quelle heure est-il ?', faits, sections)).toEqual({ fait: null, jetons: 42 });
	});

	it('refuses an identifier that is not in the brain', async () => {
		await expect(router(faux({ parsed_output: { fait: 'F-inventé' } }), 'x', faits, sections)).rejects.toThrow(PanneIA);
	});

	it('turns a refusal or an unreadable answer into a failure the screen can show', async () => {
		await expect(router(faux({ refusal: 'non' }), 'x', faits, sections)).rejects.toThrow(/refusé/);
		await expect(router(faux({ parsed_output: null }), 'x', faits, sections)).rejects.toThrow(/illisible/);
	});

	it('turns a network failure into a failure the screen can show', async () => {
		const coupe = creerClient('cle', async () => {
			throw new TypeError('réseau coupé');
		});
		await expect(router(coupe, 'x', faits, sections)).rejects.toThrow(/injoignable/);
	});
});

describe('rediger', () => {
	it('returns the reworded passage, trimmed', async () => {
		const passage = { texte: '20 € par repas', ancienne: '20', nouvelle: '28', unite: '€', sujet: 'Plafond repas', reference: 'Le plafond est de 28 €.' };
		expect(await rediger(faux({ parsed_output: { texte: ' 28 € par repas \n' } }), passage)).toBe('28 € par repas');
	});

	it('shows the model what the decided value means: the subject and the sentence of the page that states it', async () => {
		let vu = '';
		const client: Client = async (corps) => {
			vu = JSON.stringify(corps.messages);
			return faux({ parsed_output: { texte: 'x' } })(corps);
		};
		const passage = { texte: 'You can claim it if you have already travelled.', ancienne: 'have already travelled', nouvelle: 'does not apply', unite: '', sujet: 'Bereavement fare after travel', reference: 'The policy does not apply to travel that has already happened.' };
		await rediger(client, passage);
		expect(vu).toContain('Bereavement fare after travel');
		expect(vu).toContain('does not apply to travel that has already happened');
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

// The model's turns, scripted: first it calls the tools, then it concludes.
const agent = (appels: [string, object][], texte = 'Résumé.'): Client => {
	let tour = 0;
	return async () => ({
		usage: { total_tokens: 0 },
		choices: [
			{
				message:
					tour++ === 0
						? { role: 'assistant', content: null, tool_calls: appels.map(([name, x], i) => ({ id: `a${i}`, function: { name, arguments: JSON.stringify(x) } })) }
						: { role: 'assistant', content: texte }
			}
		]
	});
};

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

	it('gets the map of a small brain, reads for two rounds, then may only propose, then must conclude', async () => {
		const offerts: string[][] = [];
		const lecteur: Client = async (corps) => {
			offerts.push(((corps.tools ?? []) as { function: { name: string } }[]).map((t) => t.function.name));
			expect(corps.messages[1].content).toContain('<carte>');
			const appel = { id: `a${offerts.length}`, function: { name: 'inspecter', arguments: JSON.stringify({ id: 'F-plafond-repas' }) } };
			return { usage: { total_tokens: 0 }, choices: [{ message: { role: 'assistant', content: null, tool_calls: [appel] } }] };
		};
		await expect(agir(lecteur, 'lis tout', donnees)).rejects.toThrow(/pas conclu/);
		expect(offerts.map((o) => o.includes('inspecter'))).toEqual([true, true, false, false, false]);
		expect(offerts.map((o) => o.length > 0)).toEqual([true, true, true, true, false]);
	});

	it('shows its answer as plain text, without emphasis marks or node ids', async () => {
		const { texte } = await agir(agent([['rechercher', { texte: 'dépôt' }]], 'Où déposer le projet (F-vca-depot) : les équipes doivent savoir *maintenant*, **avant** la clôture (F-a, F-b).'), 'x', donnees);
		expect(texte).toBe('Où déposer le projet : les équipes doivent savoir maintenant, avant la clôture.');
	});

	it('fails loudly when the model ends with nothing', async () => {
		await expect(agir(agent([], ''), 'x', donnees)).rejects.toThrow(/rien proposé/);
	});

	it('turns a refusal into a failure the screen can show', async () => {
		await expect(agir(faux({ refusal: 'non' }), 'x', donnees)).rejects.toThrow(/refusé/);
	});

	it('exposes read-only Rappel tools that return data and never mutate or leak names', async () => {
		const plein = incident(
			autreCorpus,
			decision('F-retention', '45', {
				exceptions: [{ destinataire: 'Alice Martin', valeur: '30', motif: 'Accord RH pour Alice Martin' }]
			}),
			recusAutre
		);
		const rappel = resumePourAgent([plein], recusAutre);
		const etat = { ...autreCorpus, noeuds: autreCorpus.noeuds ?? [], liens: autreCorpus.liens ?? [] };
		const copie = structuredClone(rappel);
		const appels: [string, object][] = [
			['lister_incidents', {}],
			['resumer_incident', { incident: plein.id }],
			['resumer_impact', { incident: plein.id }],
			['expliquer_recu', { incident: plein.id, recu: 'R1' }],
			['proposer_remediation', { incident: plein.id }],
			['verifier_resolution', { incident: plein.id }],
			['expliquer_recu', { incident: plein.id, recu: 'R-inconnu' }],
			['resumer_incident', { incident: 'I-inconnu' }]
		];
		const journal: string[] = [];
		let phase = 0;
		const espion: Client = async (corps) => {
			if (phase === 0) {
				phase = 1;
				expect((corps as { tools?: { function: { name: string } }[] }).tools?.map((t) => t.function.name)).toEqual(
					expect.arrayContaining([
						'lister_incidents',
						'resumer_incident',
						'resumer_impact',
						'expliquer_recu',
						'proposer_remediation',
						'verifier_resolution',
						'proposer_retrait_lien'
					])
				);
				return {
					usage: { total_tokens: 0 },
					choices: [
						{
							message: {
								role: 'assistant',
								content: null,
								tool_calls: appels.map(([name, x], i) => ({ id: `a${i}`, function: { name, arguments: JSON.stringify(x) } }))
							}
						}
					]
				};
			}
			for (const m of corps.messages) {
				if (m.role === 'tool' && typeof m.content === 'string') journal.push(m.content);
			}
			return { usage: { total_tokens: 0 }, choices: [{ message: { role: 'assistant', content: 'Résumé.' } }] };
		};
		const { texte } = await agir(espion, 'explique le rappel', etat, rappel);
		expect(texte).toBe('Résumé.');
		expect(JSON.parse(journal[0])).toEqual([expect.objectContaining({ id: plein.id, fait: 'F-retention' })]);
		expect(JSON.parse(journal[1]).resume).toContain('45');
		expect(JSON.parse(journal[2]).totaux.recus).toBe(4);
		expect(JSON.parse(journal[3])).toMatchObject({ recu: 'R1', destinataire: 'D1' });
		expect(JSON.parse(journal[4]).ok).toBe(true);
		expect(JSON.parse(journal[5]).length).toBeGreaterThan(0);
		expect(journal[6]).toMatch(/Erreur :.*Reçu inconnu/);
		expect(journal[7]).toMatch(/Erreur :.*Incident inconnu/);
		const fuite = journal.join('\n');
		for (const nom of ['Alice Martin', 'Bruno', 'Chloé', 'Dan', 'Accord RH']) expect(fuite).not.toContain(nom);
		expect(rappel).toEqual(copie);
		expect(autreCorpus.faits[0].verite).toBeNull();
	});

	it('omits Rappel tools when no rappel snapshot is sent', async () => {
		const noms: string[] = [];
		const capture: Client = async (corps) => {
			noms.push(...((corps as { tools?: { function: { name: string } }[] }).tools ?? []).map((t) => t.function.name));
			return { usage: { total_tokens: 0 }, choices: [{ message: { role: 'assistant', content: 'sans' } }] };
		};
		await agir(capture, 'x', donnees);
		expect(noms).not.toContain('lister_incidents');
		expect(noms).toContain('rechercher');
		expect(noms).toContain('proposer_retrait_lien');
	});
});
