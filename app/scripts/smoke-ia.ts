// Live smoke test of Rappel's AI drafting, run by a developer: `node app/scripts/smoke-ia.ts`
// with RAPPEL_IA_* set in the environment. At most 10 provider calls; never prints the key.
import { readFileSync } from 'node:fs';
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';
import { analyserImpact, contexteCorrection, indexerRecus, type Resolution } from '@brainscan/moteur/rappel/index.ts';
import { creerLimiteur } from '../src/lib/server/rappel/limites.ts';
import { configDepuisEnv, fournisseurOpenAI } from '../src/lib/server/rappel/openai.ts';
import { rediger } from '../src/lib/server/rappel/rediger.ts';

const config = configDepuisEnv(process.env);
if (!config) {
	console.error('Bloqué : RAPPEL_IA_BASE_URL et RAPPEL_IA_MODELE ne sont pas définis.');
	process.exit(2);
}
const donnees: DonneesCerveau = JSON.parse(readFileSync(new URL('../../moteur/data/brain.json', import.meta.url), 'utf8'));
const ia = {
	fournisseur: fournisseurOpenAI(config),
	limiteur: creerLimiteur({ parClient: 10, fenetreMs: 60_000, maxAppels: Math.min(config.maxAppels, 10) }),
	client: 'smoke'
};
console.log(`Fournisseur : ${new URL(config.baseUrl).host} · modèle ${config.modele} · clé ${config.cle ? 'fournie' : 'absente'}`);

const essais = donnees.faits.filter((f) => new Set(f.enonces.map((e) => e.valeur)).size > 1).slice(0, 3);
let echecs = 0;
for (const fait of essais) {
	const valeur = fait.enonces[0].valeur;
	const resolution: Resolution = {
		fait: fait.id, valeur, par: 'smoke', decideLe: new Date().toISOString().slice(0, 10), nature: 'correction',
		effetLe: null, valeurPrecedente: null, exceptions: [], version: 1
	};
	const interdites = [...new Set(fait.enonces.map((e) => e.valeur))].filter((v) => v !== valeur);
	for (const cible of ['page', 'personne'] as const) {
		const ctx = contexteCorrection(analyserImpact(donnees, resolution, indexerRecus([]), new Set()), resolution, cible, donnees);
		const r = await rediger(ctx, interdites, { ia });
		if (r.mode !== 'ia') echecs++;
		console.log(`${fait.id} · ${cible} → ${r.mode} · ${r.latenceMs} ms · validation ${r.validation.ok ? 'ok' : r.validation.raisons.join(' ')}` +
			(r.erreur ? ` · ${r.erreur.type} : ${r.erreur.message}` : ''));
		console.log(`  ${r.proposition.objet}\n  ${r.proposition.texte.replaceAll('\n', '\n  ')}`);
	}
}
process.exit(echecs ? 1 : 0);
