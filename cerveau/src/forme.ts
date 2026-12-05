import type { EtatNoeud, Noeud } from '@brainscan/moteur/types.ts';

// Brain frame, in scene units: x left→right, y down→up, z back→front.
// Each hemisphere is an ellipsoid whose radii differ above/below and front/back.
type Ellipsoide = { c: [number, number, number]; rx: number; haut: number; bas: number; avant: number; arriere: number };

const hemisphere = (cote: number): Ellipsoide => ({ c: [44 * cote, 4, 0], rx: 42, haut: 62, bas: 40, avant: 100, arriere: 88 });
const temporal = (cote: number): Ellipsoide => ({ c: [50 * cote, -26, 14], rx: 28, haut: 22, bas: 22, avant: 46, arriere: 46 });
const CERVELET: Ellipsoide = { c: [0, -40, -60], rx: 56, haut: 22, bas: 20, avant: 26, arriere: 30 };

/** Normalised radius of `p` in `e`: < 1 inside, 1 on the surface. */
function rho(e: Ellipsoide, x: number, y: number, z: number) {
	const dx = (x - e.c[0]) / e.rx;
	const dy = (y - e.c[1]) / (y > e.c[1] ? e.haut : e.bas);
	const dz = (z - e.c[2]) / (z > e.c[2] ? e.avant : e.arriere);
	return Math.hypot(dx, dy, dz);
}

export const dansCerveau = (x: number, y: number, z: number, marge = 0.98) =>
	rho(hemisphere(-1), x, y, z) < marge || rho(hemisphere(1), x, y, z) < marge;

/**
 * Where a node sits in the brain. Data positions live in a ±100 cube; they are stretched to the
 * brain's proportions, then pulled into their hemisphere (chosen by the sign of x) if they stick out.
 */
export function placer(n: Pick<Noeud, 'x' | 'y' | 'z'>): [number, number, number] {
	const e = hemisphere(n.x < 0 ? -1 : 1);
	const p = [n.x * 0.86, n.y * 0.55, n.z * 0.9];
	const r = rho(e, p[0], p[1], p[2]);
	if (r <= 0.8) return p as [number, number, number];
	return p.map((v, i) => e.c[i] + (v - e.c[i]) * (0.8 / r)) as [number, number, number];
}

// Cheap folds: warped sines on the surface give wavy gyri; points in the sulci are mostly dropped.
const plis = (x: number, y: number, z: number) =>
	(Math.sin(x * 0.16 + Math.sin(y * 0.11) * 2.4) * Math.cos(z * 0.13 + Math.sin(x * 0.09) * 2.1) +
		0.7 * Math.sin(y * 0.19 + Math.cos(z * 0.07) * 2.6 + Math.sin(x * 0.05))) /
	1.7;

type Point = { p: [number, number, number]; teinte: number };

// Brain stem: a slanted cylinder under the cerebellum.
function tronc(alea: () => number): Point {
	const a = alea() * 2 * Math.PI;
	const y = -88 + alea() * 50;
	return { p: [Math.cos(a) * 11, y, -22 + Math.sin(a) * 11 - (y + 40) * 0.3], teinte: 0.85 + alea() * 0.15 };
}

function lobe(tirage: number, cote: number) {
	if (tirage < 0.17) return CERVELET;
	return tirage >= 0.3 ? hemisphere(cote) : temporal(cote);
}

/** A point on (or, for the core, inside) a lobe; null when it falls in a sulcus or hidden inside the hemispheres. */
function surLobe(tirage: number, cote: number, alea: () => number, gauss: () => number): Point | null {
	const cortex = tirage >= 0.3;
	const e = lobe(tirage, cote);
	const [dx, dy, dz] = [gauss(), gauss(), gauss()];
	const l = Math.hypot(dx, dy, dz) || 1;
	const [ux, uy, uz] = [dx / l, dy / l, dz / l];
	const s = [ux * e.rx, uy * (uy > 0 ? e.haut : e.bas), uz * (uz > 0 ? e.avant : e.arriere)];
	const coeur = alea() < 0.12;
	// The cerebellum has thin horizontal folia; the cortex has wavy gyri.
	const pli = e === CERVELET ? Math.sin(s[1] * 0.9 + Math.sin(s[0] * 0.08) * 1.5) : plis(s[0], s[1], s[2]);
	if (!coeur && pli < -0.2 && alea() > 0.12) return null;
	const k = coeur ? Math.sqrt(alea()) * 0.7 : (1 + 0.04 * pli) * (1 - 0.05 * alea() ** 2);
	const p: [number, number, number] = [e.c[0] + s[0] * k, e.c[1] + s[1] * k, e.c[2] + s[2] * k];
	// Temporal lobes and cerebellum only show where they stick out of the hemispheres.
	if (!cortex && dansCerveau(...p)) return null;
	if (coeur) return { p, teinte: alea() * 0.15 };
	return { p, teinte: Math.min(1, Math.max(0, 0.42 - p[1] / 130 + (e === CERVELET ? 0.35 : 0) + alea() * 0.2)) };
}

/** The decorative point cloud: positions, scattered start positions for the intro, gradient 0 (yellow) → 1 (red), seed. */
export function nuage(n: number, alea = Math.random) {
	const positions = new Float32Array(n * 3);
	const departs = new Float32Array(n * 3);
	const teintes = new Float32Array(n);
	const graines = new Float32Array(n);
	const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());

	let i = 0;
	while (i < n) {
		const tirage = alea();
		const cote = alea() < 0.5 ? -1 : 1;
		const point = tirage < 0.03 ? tronc(alea) : surLobe(tirage, cote, alea, gauss);
		if (!point) continue;
		positions.set(point.p, i * 3);
		const [ax, ay, az] = [gauss(), gauss(), gauss()];
		const r = (260 + alea() * 220) / (Math.hypot(ax, ay, az) || 1);
		departs.set([ax * r, ay * r, az * r], i * 3);
		teintes[i] = point.teinte;
		graines[i] = alea();
		i++;
	}
	return { positions, departs, teintes, graines };
}

/** When a node switches from the state it shows to the state it should show. */
export type Bascule = { avant: EtatNoeud; apres: EtatNoeud; t: number };
export type Onde =
	| { type: 'scan'; haut: number; vitesse: number }
	| { type: 'reparation'; origine: [number, number, number]; vitesse: number }
	| null;

export const etatA = (b: Bascule, t: number) => (t < b.t ? b.avant : b.apres);

/**
 * Plan every node's switch at time `t0`. A scan blanks every node, then reveals them as a plane
 * sweeps down; a repair keeps the old state until a sphere growing from `origine` reaches the node.
 */
export function planifier(
	positions: [number, number, number][],
	affiches: EtatNoeud[],
	cibles: EtatNoeud[],
	onde: Onde,
	t0: number
): Bascule[] {
	return cibles.map((apres, i) => {
		const [x, y, z] = positions[i];
		if (onde?.type === 'scan') return { avant: 'neutre', apres, t: t0 + Math.max(0, onde.haut - y) / onde.vitesse };
		if (onde?.type === 'reparation' && affiches[i] !== apres) {
			const [ox, oy, oz] = onde.origine;
			return { avant: affiches[i], apres, t: t0 + Math.hypot(x - ox, y - oy, z - oz) / onde.vitesse };
		}
		return { avant: apres, apres, t: t0 };
	});
}
