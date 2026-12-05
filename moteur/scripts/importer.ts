// Import a folder of Markdown pages (a wiki export, a git repo) into sections, incrementally.
// Usage: npm run importer -w @brainscan/moteur -- <folder> --base <url of the folder> [--commit <id>] [--sortie <file>]
// Only new or modified sections are listed for fact extraction; unchanged ones keep their facts.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { changements, decouper } from '../src/import.ts';
import { verifier } from '../src/moteur.ts';
import type { DonneesCerveau, Section } from '../src/types.ts';

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		base: { type: 'string' },
		commit: { type: 'string' },
		sortie: { type: 'string', default: 'data/import.json' }
	}
});
const dossier = positionals[0];
if (!dossier || !values.base)
	throw new Error('Usage : importer <dossier> --base <url du dossier> [--commit <id>] [--sortie <fichier>]');
const commit =
	values.commit ??
	execFileSync('git', ['-C', dossier, 'rev-parse', 'HEAD'], {
		encoding: 'utf8'
	}).trim();

const fichiers = readdirSync(dossier, { recursive: true, encoding: 'utf8' })
	.filter((f) => f.endsWith('.md'))
	.sort();
const sections = fichiers.flatMap((f) =>
	decouper(f.replaceAll('\\', '/'), readFileSync(join(dossier, f), 'utf8'), values.base!, commit)
);
const doubles = sections.map((s) => s.id).filter((id, i, ids) => ids.indexOf(id) !== i);
if (doubles.length) throw new Error(`Identifiants de section en double : ${[...new Set(doubles)].join(', ')}`);

const empreinte = (s: Section) => createHash('sha256').update(`${s.titre}\n${s.texte}`).digest('hex');
const empreintes = Object.fromEntries(sections.map((s) => [s.id, empreinte(s)]));
const avant: Record<string, string> = existsSync(values.sortie) ? JSON.parse(readFileSync(values.sortie, 'utf8')).empreintes : {};
const { aLire, inchangees, supprimees } = changements(avant, empreintes);
writeFileSync(values.sortie, JSON.stringify({ commit, empreintes, sections }, null, '\t') + '\n');

// Statements of the current brain whose quote is gone from its section: their fact must be re-checked.
const brain: DonneesCerveau = JSON.parse(readFileSync('data/brain.json', 'utf8'));
const parId = new Map(sections.map((s) => [s.id, s]));
const perimes = brain.faits.flatMap((f) =>
	f.enonces.filter((e) => parId.has(e.section) && !verifier(e, parId.get(e.section)!)).map((e) => `${f.id} ← ${e.section}`)
);

console.log(`${fichiers.length} pages, ${sections.length} sections → ${values.sortie}`);
console.log(`À lire par l'extraction : ${aLire.length} · inchangées : ${inchangees.length} · supprimées : ${supprimees.length}`);
for (const id of aLire) console.log(`  lire  ${id}`);
for (const id of supprimees) console.log(`  retirée  ${id}`);
for (const p of perimes) console.log(`  énoncé périmé  ${p}`);
