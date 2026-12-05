// Build a brain from imported sections and extracted facts (by an agent, a model or a human), checking every quote.
// Usage: npm run assembler -w @brainscan/moteur -- --import <import.json> --faits <faits.json> --sortie <brain.json>
// Fails with the list of statements whose quote is not in its section, or whose value is not in its quote.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { assembler, type Extraction } from '../src/assembler.ts';
import type { Section } from '../src/types.ts';

const { values } = parseArgs({ options: { import: { type: 'string' }, faits: { type: 'string' }, sortie: { type: 'string' } } });
if (!values.import || !values.faits || !values.sortie)
	throw new Error('Usage : assembler --import <import.json> --faits <faits.json> --sortie <brain.json>');

const sections: Section[] = JSON.parse(readFileSync(values.import, 'utf8')).sections;
const extraction: Extraction = JSON.parse(readFileSync(values.faits, 'utf8'));
const brain = assembler(sections, extraction);
writeFileSync(values.sortie, JSON.stringify(brain, null, '\t') + '\n');
console.log(`${brain.faits.length} faits, ${brain.sections.length} sections, ${brain.noeuds.length} nœuds → ${values.sortie}`);
