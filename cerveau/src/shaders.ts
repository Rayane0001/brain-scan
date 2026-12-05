// GLSL for the brain. Sizes are in world units; uEchelle turns them into pixels at distance 1.

export const nuageVS = /* glsl */ `
attribute vec3 aDepart;
attribute float aTeinte, aGraine;
uniform float uTemps, uEchelle, uApparition, uScanY, uScan, uRepR, uRep;
uniform vec3 uRepO, uCoeur, uBord, uOr, uFaisceau;
varying vec3 vC;
varying float vA;
void main() {
	// Intro: every point flies in from far away, with a staggered start, and settles in place.
	float k = clamp(uApparition * 1.6 - aGraine * 0.6, 0.0, 1.0);
	k = 1.0 - pow(1.0 - k, 3.0);
	vec3 p = mix(aDepart, position, k);
	float scan = uScan * exp(-pow((position.y - uScanY) / 4.0, 2.0));
	float rep = uRep * exp(-pow((distance(position, uRepO) - uRepR) / 7.0, 2.0));
	vec3 c = mix(uCoeur, uBord, aTeinte);
	c = mix(c, uFaisceau, scan);
	c = mix(c, uOr, rep);
	vC = c;
	vA = (0.2 + 0.08 * sin(uTemps * 1.3 + aGraine * 40.0)) * k + scan * 0.3 + rep * 0.25;
	vec4 mv = modelViewMatrix * vec4(p, 1.0);
	gl_PointSize = max(1.0, (0.85 + scan * 1.1 + rep * 0.9) * uEchelle / -mv.z);
	gl_Position = projectionMatrix * mv;
}`;

export const nuageFS = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
	float a = smoothstep(1.0, 0.1, length(gl_PointCoord * 2.0 - 1.0)) * vA;
	gl_FragColor = vec4(vC * a, 1.0);
}`;

export const noeudVS = /* glsl */ `
attribute vec3 aCouleur;
attribute float aTaille, aForme, aFlash, aChoisi, aPhase;
uniform float uTemps, uEchelle, uCalme;
varying vec3 vCouleur;
varying float vForme, vFlash, vChoisi, vPhase;
void main() {
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	float s = aTaille;
	if (aForme > 2.5) s *= 1.0 + 0.1 * (1.0 - uCalme) * sin(uTemps * 5.0 + aPhase);
	float f = (uTemps - aFlash) / 0.9;
	vFlash = f >= 0.0 && f < 1.0 ? f : -1.0;
	if (vFlash >= 0.0) s *= 1.0 + 0.4 * (1.0 - vFlash);
	vCouleur = aCouleur;
	vForme = aForme;
	vChoisi = aChoisi;
	vPhase = aPhase;
	gl_PointSize = min(s * uEchelle / -mv.z, 220.0);
	gl_Position = projectionMatrix * mv;
}`;

// Shapes (read in black and white): 0 disc, 2 hollow diamond, 3 disc + rippling ring; selection adds ink-coloured corner brackets.
export const noeudFS = /* glsl */ `
uniform float uTemps, uVisible, uCalme;
uniform vec3 uChoix;
varying vec3 vCouleur;
varying float vForme, vFlash, vChoisi, vPhase;
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float d = length(p);
	float a;
	if (vForme < 0.5) {
		a = smoothstep(0.36, 0.3, d);
	} else if (vForme < 2.5) {
		float m = abs(p.x) + abs(p.y);
		a = smoothstep(0.08, 0.03, abs(m - 0.42));
	} else {
		float k = uCalme > 0.5 ? 0.45 : fract(uTemps * 0.7 + vPhase);
		float r = 0.38 + 0.5 * k;
		a = smoothstep(0.28, 0.22, d) + (1.0 - k) * smoothstep(0.06, 0.0, abs(d - r));
	}
	if (vFlash >= 0.0) a += (1.0 - vFlash) * smoothstep(0.07, 0.0, abs(d - (0.3 + 0.65 * vFlash))) * 0.8;
	vec2 q = abs(p);
	float coin = step(0.84, max(q.x, q.y)) * step(max(q.x, q.y), 0.9) * step(0.55, min(q.x, q.y)) * 0.7;
	// The core keeps its state colour; the selection is the brackets around it.
	vec3 c = (vCouleur * a * 1.4 + uChoix * vChoisi * coin) * uVisible;
	if (max(c.r, max(c.g, c.b)) < 0.004) discard;
	gl_FragColor = vec4(c, 1.0);
}`;

export const cometeVS = /* glsl */ `
attribute float aA;
uniform float uEchelle;
varying float vA;
void main() {
	vA = aA;
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	gl_PointSize = max(1.0, (2.0 + 5.0 * aA) * uEchelle / -mv.z);
	gl_Position = projectionMatrix * mv;
}`;

export const cometeFS = /* glsl */ `
uniform vec3 uCouleur;
varying float vA;
void main() {
	float a = smoothstep(1.0, 0.0, length(gl_PointCoord * 2.0 - 1.0)) * vA;
	gl_FragColor = vec4(uCouleur * a * 1.1, 1.0);
}`;
