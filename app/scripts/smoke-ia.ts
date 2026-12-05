// Live smoke test of Rappel's AI drafting, run by a developer: `node app/scripts/smoke-ia.ts`
// with ANTHROPIC_API_KEY or the RAPPEL_IA_* override in the environment. At most 10 provider calls; never prints the key.
import { readFileSync } from 'node:fs';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import { analyserImpact, contexteCorrection, indexerRecus, type Resolution } from '@brainscan/moteur/rappel/index.ts';
import { creerLimiteur } from '../src/lib/server/rappel/limites.ts';
import { creerClient, MODELE } from '../src/lib/server/ia.ts';
import { fournisseurAnthropic } from '../src/lib/server/rappel/anthropic.ts';
import { configDepuisEnv, fournisseurOpenAI, maxAppelsDepuisEnv } from '../src/lib/server/rappel/openai.ts';
import { rediger } from '../src/lib/server/rappel/rediger.ts';

const compatible = !!process.env.RAPPEL_IA_BASE_URL?.trim();
const config = compatible ? configDepuisEnv(process.env) : null;
const cle = process.env.ANTHROPIC_API_KEY;
if (compatible ? !config : !cle) {
	console.error('Bloqué : configurez ANTHROPIC_API_KEY ou RAPPEL_IA_BASE_URL avec RAPPEL_IA_MODELE.');
	process.exit(2);
}
const donnees: DonneesCerveau = JSON.parse(readFileSync(new URL('../../moteur/data/brain.json', import.meta.url), 'utf8'));
const ia = {
	fournisseur: config ? fournisseurOpenAI(config) : fournisseurAnthropic(() => creerClient(cle!)),
	limiteur: creerLimiteur({ parClient: 10, fenetreMs: 60_000, maxAppels: Math.min(maxAppelsDepuisEnv(process.env), 10) }),
	client: 'smoke'
};
console.log(config
	? `Fournisseur : ${new URL(config.baseUrl).host} · modèle ${config.modele} · clé ${config.cle ? 'fournie' : 'absente'}`
	: `Fournisseur : Anthropic · modèle ${MODELE} · clé fournie`);

const essais = donnees.faits.filter((f) => new Set(f.enonces.map((e) => e.valeur)).size > 1).slice(0, 3);
let echecs = 0;
for (const fait of essais) {
	const valeur = fait.enonces[0].valeur;
	const resolution: Resolution = {
		fait: fait.id, valeur, par: 'smoke', decideLe: new Date().toISOString().slice(0, 10), nature: 'correction',
		effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
	};
	const interdites = [...new Set(fait.enonces.map((e) => e.valeur))].filter((v) => v !== valeur);
	const ctx = contexteCorrection(analyserImpact(donnees, resolution, indexerRecus([]), new Set()), resolution, 'personne', donnees);
	const r = await rediger(ctx, interdites, { ia });
	if (r.mode !== 'ia') echecs++;
	console.log(`${fait.id} · personne → ${r.mode} · ${r.latenceMs} ms · validation ${r.validation.ok ? 'ok' : r.validation.raisons.join(' ')}` +
		(r.erreur ? ` · ${r.erreur.type} : ${r.erreur.message}` : ''));
	console.log(`  ${r.proposition.objet}\n  ${r.proposition.texte.replaceAll('\n', '\n  ')}`);
}
process.exit(echecs ? 1 : 0);
