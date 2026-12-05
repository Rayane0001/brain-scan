import { donnees } from '@brainscan/moteur/donnees.ts';
import { expect, it } from 'vitest';
import { dansCerveau, etatA, nuage, placer, planifier, type Onde } from './forme.ts';

it('places every node inside the brain, even ones far outside the data cube', () => {
	for (const n of [...donnees.noeuds, { x: 0, y: 0, z: 0 }, { x: 400, y: -400, z: 400 }]) {
		expect(dansCerveau(...placer(n), 0.81)).toBe(true);
	}
});

it('fills the cloud with exactly the points asked for', () => {
	const { positions, teintes } = nuage(500);
	expect(positions).toHaveLength(1500);
	expect(positions.every(Number.isFinite)).toBe(true);
	expect(teintes.every((t) => t >= 0 && t <= 1)).toBe(true);
});

it('a scan blanks every node, then reveals the highest first', () => {
	const b = planifier([[0, 50, 0], [0, -50, 0]], ['conflit', 'accorde'], ['conflit', 'accorde'], { type: 'scan', haut: 80, vitesse: 100 }, 10);
	expect(b.map((x) => etatA(x, 10))).toEqual(['neutre', 'neutre']);
	expect(b.map((x) => etatA(x, 10.5))).toEqual(['conflit', 'neutre']);
	expect(b.map((x) => etatA(x, 11.5))).toEqual(['conflit', 'accorde']);
});

it('a repair keeps the old state until the wave from the decided node arrives', () => {
	const onde: Onde = { type: 'reparation', origine: [0, 0, 0], vitesse: 100 };
	const b = planifier([[0, 0, 0], [100, 0, 0], [50, 0, 0]], ['conflit', 'conflit', 'accorde'], ['accorde', 'accorde', 'accorde'], onde, 0);
	expect(b.map((x) => etatA(x, 0.5))).toEqual(['accorde', 'conflit', 'accorde']);
	expect(b.map((x) => etatA(x, 1))).toEqual(['accorde', 'accorde', 'accorde']);
});

it('without a wave, states change at once', () => {
	expect(planifier([[0, 0, 0]], ['conflit'], ['accorde'], null, 3).map((x) => etatA(x, 3))).toEqual(['accorde']);
});
