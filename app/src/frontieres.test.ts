import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// The three projects stay independent only if their dependencies go one way:
// moteur ← cerveau ← app. This fails when a project imports one it must not know.
const INTERDITS: Record<string, RegExp> = {
	'../moteur/src': /@brainscan\/cerveau|#lib|\.\.\/\.\.\//,
	'../cerveau/src': /#lib|\.\.\/\.\.\/(app|moteur)\//
};

const fichiers = (dossier: string): string[] =>
	readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? fichiers(join(dossier, e.name)) : [join(dossier, e.name)]
	);

it('moteur and cerveau never import a project above them', () => {
	const fautes: string[] = [];
	for (const [dossier, interdit] of Object.entries(INTERDITS)) {
		for (const fichier of fichiers(dossier)) {
			for (const [, cible] of readFileSync(fichier, 'utf8').matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
				if (interdit.test(cible)) fautes.push(`${fichier} → ${cible}`);
			}
		}
	}
	expect(fautes).toEqual([]);
});

it('the brain component itself only needs the shared types', () => {
	const imports = [...readFileSync('../cerveau/src/Cerveau.svelte', 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)];
	expect(imports.map(([, cible]) => cible)).toEqual(['@brainscan/moteur/types.ts']);
});
