// Spec D5: read imported sections with Claude, keep the statements whose quote checks out, group them by key.
// Usage (from app/): npm run extraire -- --import <import.json> --sortie <faits.json> [--pages finance/,security/] [--max-sections 200]
// The key comes from ANTHROPIC_API_KEY, or app/.dev.vars. Then: npm run assembler -w @brainscan/moteur -- --import ... --faits ... --sortie ...
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { extraire } from '@brainscan/moteur/extraction.ts';
import type { Section } from '@brainscan/moteur/types.ts';
import { creerClient, lecteurClaude } from '../src/lib/server/ia.ts';

const { values } = parseArgs({
	options: { import: { type: 'string' }, sortie: { type: 'string' }, pages: { type: 'string' }, 'max-sections': { type: 'string' } }
});
if (!values.import || !values.sortie) throw new Error('Usage : extraire --import <import.json> --sortie <faits.json> [--pages a/,b/] [--max-sections N]');
const cle = process.env.ANTHROPIC_API_KEY;
if (!cle) throw new Error('ANTHROPIC_API_KEY manquante (variable d’environnement ou app/.dev.vars).');

const prefixes = values.pages?.split(',') ?? [''];
const sections = (JSON.parse(readFileSync(values.import, 'utf8')).sections as Section[])
	.filter((s) => prefixes.some((p) => s.url.includes(`/${p}`)))
	// Only sections with a figure can state a rule with a value: the rest is not worth a model call.
	.filter((s) => /\d/.test(s.texte))
	.slice(0, Number(values['max-sections'] ?? Infinity));
console.log(`${sections.length} sections à lire`);

const { faits, refuses } = await extraire(sections, lecteurClaude(creerClient(cle)));
const domaines = [...new Set(faits.map((f) => f.domaine))];
writeFileSync(
	values.sortie,
	JSON.stringify({ vues: [{ id: 'tout', nom: 'Tout le cerveau', domaines, publique: true }], faits, noeuds: [], liens: [] }, null, '\t') + '\n'
);
const contradictions = faits.filter((f) => new Set(f.enonces.map((e) => e.valeur)).size > 1);
console.log(`${faits.length} faits, dont ${contradictions.length} contradictions → ${values.sortie}`);
for (const f of contradictions) console.log(`  ${f.id} : ${f.enonces.map((e) => `${e.valeur} (${e.section})`).join(' / ')}`);
console.log(`${refuses.length} relevés refusés par la vérification :`);
for (const r of refuses) console.log(`  ${r}`);
