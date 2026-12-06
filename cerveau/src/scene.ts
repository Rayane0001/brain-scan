import type { EtatNoeud, Lien, Noeud } from '@brainscan/moteur/types.ts';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { etatA, nuage, placer, planifier, type Bascule, type Onde } from './forme.ts';
import * as S from './shaders.ts';

// Loaded in the browser only (dynamic import from Cerveau3D). Every three.js object lives here,
// out of Svelte's reactive state. The component hands over its props; this file draws them.

/** A colour of the charte (tokens.css): the brain and the page share one palette. */
function jeton(nom: string) {
	const valeur = getComputedStyle(document.documentElement).getPropertyValue(`--${nom}`).trim();
	if (!valeur) throw new Error(`Couleur --${nom} absente : tokens.css n'est pas chargé`);
	return valeur;
}
// Shape carries the state too, so it reads in black and white: 0 disc, 2 hollow diamond, 3 disc + ripple.
const FORME: Record<EtatNoeud, number> = { neutre: 0, accorde: 0, desynchronise: 2, conflit: 3 };
const GRANDEUR: Record<EtatNoeud, number> = { neutre: 0.7, accorde: 1, desynchronise: 1.2, conflit: 1.5 };
const TAILLE: Record<Noeud['type'], number> = { fait: 17, section: 11, equipe: 9, outil: 9, processus: 9, role: 9, marche: 9, produit: 9 };
const RAYON = 118; // bounding radius of the brain, for framing
const SCAN = { haut: 72, bas: -96, vitesse: 62 };
const REPARATION = 130;

export type Options = {
	/** prefers-reduced-motion: no intro, no rotation, waves and flights jump to their end. */
	reduit: boolean;
	/** Phone-sized screen: fewer decorative points, lower pixel ratio. */
	petit: boolean;
	/** Called as conflicts light up during a scan; null once the scan read-out should go. */
	oncompte: (n: number | null) => void;
	/** Called once if the brain draws under 30 fps at start, or has no GPU: the component turns light mode on. */
	onlent: () => void;
};
export type Scene = ReturnType<typeof creerScene>;

export function creerScene(toile: HTMLCanvasElement, opts: Options) {
	const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(devicePixelRatio, opts.petit ? 1.25 : 1.75));
	const COULEUR: Record<EtatNoeud, string> = { neutre: jeton('neutre'), accorde: jeton('accord'), desynchronise: jeton('reparer'), conflit: jeton('conflit') };
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(jeton('fond'));
	const camera = new THREE.PerspectiveCamera(38, 1, 1, 2000);
	camera.position.set(-210, 120, 260);
	const controles = new OrbitControls(camera, toile);
	Object.assign(controles, { enableDamping: true, enablePan: false, minDistance: 70, maxDistance: 700, autoRotateSpeed: 0.7 });
	controles.target.set(0, -6, 0);

	// UnrealBloomPass already blurs from a half-resolution mip, so the halo costs a quarter of the pixels.
	// Threshold above the cloud's brightness: only neurons glow. 20k faint points over it add up to a red fog.
	const composer = new EffectComposer(renderer);
	const halo = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.1, 0.6);
	composer.addPass(new RenderPass(scene, camera));
	halo.enabled = false;
	composer.addPass(halo);
	composer.addPass(new OutputPass());

	const horloge = performance.now() / 1000;
	const maintenant = () => performance.now() / 1000 - horloge;
	const intro = opts.reduit ? 0 : 2.2;
	const temps = { value: 0 };
	const echelle = { value: 1 };

	// Decorative cloud: the brain's silhouette, the scan plane and the repair sphere.
	const nu = nuage(opts.petit ? 9000 : 20000);
	const geoNuage = new THREE.BufferGeometry();
	geoNuage.setAttribute('position', new THREE.BufferAttribute(nu.positions, 3));
	geoNuage.setAttribute('aDepart', new THREE.BufferAttribute(nu.departs, 3));
	geoNuage.setAttribute('aTeinte', new THREE.BufferAttribute(nu.teintes, 1));
	geoNuage.setAttribute('aGraine', new THREE.BufferAttribute(nu.graines, 1));
	const uNuage = {
		uTemps: temps,
		uEchelle: echelle,
		uApparition: { value: opts.reduit ? 1 : 0 },
		uScanY: { value: 0 },
		uScan: { value: 0 },
		uRepO: { value: new THREE.Vector3() },
		uRepR: { value: 0 },
		uRep: { value: 0 },
		// Colour means a state: the decoration stays out of it, a grey-green core and the machine's lavender at the rim.
		uCoeur: { value: new THREE.Color(jeton('coeur')) },
		uBord: { value: new THREE.Color(jeton('machine')) },
		uFaisceau: { value: new THREE.Color(jeton('machine')) }, // the scan beam is the machine
		uOr: { value: new THREE.Color(jeton('accord')) } // the repair wave: what it reaches becomes "accordé"
	};
	const additif = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
	const silhouette = new THREE.Points(geoNuage, new THREE.ShaderMaterial({ ...additif, uniforms: uNuage, vertexShader: S.nuageVS, fragmentShader: S.nuageFS }));
	silhouette.visible = false; // off by default: the neurons are the product, the outline is decoration
	scene.add(silhouette);

	// Neurons: one point per node, state written into attributes every frame.
	const uNoeuds = { uTemps: temps, uEchelle: echelle, uVisible: { value: opts.reduit ? 1 : 0 }, uCalme: { value: opts.reduit ? 1 : 0 }, uChoix: { value: new THREE.Color(jeton('encre')) } };
	const matNoeuds = new THREE.ShaderMaterial({ ...additif, uniforms: uNoeuds, vertexShader: S.noeudVS, fragmentShader: S.noeudFS });
	let neurones: THREE.Points | null = null;
	const matLiens = new THREE.LineBasicMaterial({ ...additif, vertexColors: true, opacity: 0.55 });
	const matProposes = new THREE.LineDashedMaterial({ ...additif, color: jeton('encre'), opacity: 0.35, dashSize: 3, gapSize: 3 });
	let liens: THREE.LineSegments | null = null;
	let proposes: THREE.LineSegments | null = null;

	// The search impulse: a blue trail drawn along `chemin`, led by a comet.
	const matTrace = new THREE.LineBasicMaterial({ ...additif, color: jeton('machine'), opacity: 0.75 });
	let trace: THREE.Line | null = null;
	const COMETE = 36;
	const geoComete = new THREE.BufferGeometry();
	geoComete.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COMETE * 3), 3));
	geoComete.setAttribute('aA', new THREE.BufferAttribute(Float32Array.from({ length: COMETE }, (_, j) => (1 - j / COMETE) ** 2), 1));
	const comete = new THREE.Points(geoComete, new THREE.ShaderMaterial({ ...additif, uniforms: { uEchelle: echelle, uCouleur: { value: new THREE.Color(jeton('machine')) } }, vertexShader: S.cometeVS, fragmentShader: S.cometeFS }));
	comete.visible = false;
	comete.frustumCulled = false;
	scene.add(comete);

	// Node state, kept in plain arrays indexed like `noeuds`.
	let ids: string[] = [];
	let types: Noeud['type'][] = [];
	let positions: [number, number, number][] = [];
	let boutons: HTMLElement[] = [];
	let affiches: EtatNoeud[] = [];
	let bascules: Bascule[] = [];
	let choisi = -1;
	let derniers: Record<string, EtatNoeud> = {};
	let choisiId: string | null = null;
	let derniereOnde: 'scan' | 'reparation' | null = null;
	let finScan = -1;
	let repartir = -99;
	let avecFlash = false; // only waves flash the nodes they reach
	let cheminIds: string[] = [];
	let compte: number | null = null;
	let tenu = 0; // pointers and focus currently holding the rotation
	let isolesIds: string[] | null = null; // nodes shown at full strength; null = all
	let isoles: Set<number> | null = null;
	let places: string[] = []; // last transform written per button: unchanged ones are not touched
	const rayon = new THREE.Raycaster();
	const pointeur = new THREE.Vector2();
	let manipule = false;
	let vol: { t0: number; de: [THREE.Vector3, THREE.Vector3]; vers: [THREE.Vector3, THREE.Vector3] } | null = null;
	let influx: { points: THREE.Vector3[]; longueurs: number[]; arrets: number[]; t0: number; prochain: number } | null = null;
	controles.addEventListener('start', () => (manipule = true));

	const attribut = (nom: string) => neurones!.geometry.getAttribute(nom) as THREE.BufferAttribute;
	const couleur = new THREE.Color();

	function dessinerNoeud(i: number, e: EtatNoeud, flash: number | null) {
		const eteint = isoles !== null && !isoles.has(i);
		couleur.set(COULEUR[e]).multiplyScalar(eteint ? 0.22 : 1);
		attribut('aCouleur').setXYZ(i, couleur.r, couleur.g, couleur.b);
		attribut('aForme').setX(i, FORME[e]);
		attribut('aTaille').setX(i, TAILLE[types[i]] * GRANDEUR[e] * (i === choisi ? 1.25 : 1) * (eteint ? 0.5 : 1));
		if (flash !== null) attribut('aFlash').setX(i, flash);
		affiches[i] = e;
		for (const a of ['aCouleur', 'aForme', 'aTaille', 'aFlash']) attribut(a).needsUpdate = true;
	}

	function ondeVers(cible: number, type: 'scan' | 'reparation'): Onde {
		if (opts.reduit) return null;
		if (type === 'scan') return { type, haut: SCAN.haut, vitesse: SCAN.vitesse };
		return { type, origine: cible >= 0 ? positions[cible] : [0, 0, 0], vitesse: REPARATION };
	}

	function poserVol(cible: THREE.Vector3, distance: number) {
		const dir = camera.position.clone().sub(controles.target).normalize();
		const vers: [THREE.Vector3, THREE.Vector3] = [cible.clone().addScaledVector(dir, distance), cible.clone()];
		if (opts.reduit) {
			camera.position.copy(vers[0]);
			controles.target.copy(vers[1]);
			return;
		}
		vol = { t0: maintenant(), de: [camera.position.clone(), controles.target.clone()], vers };
	}

	const distanceCadre = () => {
		const v = THREE.MathUtils.degToRad(camera.fov) / 2;
		const h = Math.atan(Math.tan(v) * camera.aspect);
		return RAYON / Math.sin(Math.min(v, h));
	};

	function redimensionner() {
		const { clientWidth: l, clientHeight: h } = toile;
		if (!l || !h) return;
		renderer.setSize(l, h, false);
		composer.setSize(l, h);
		camera.aspect = l / h;
		camera.updateProjectionMatrix();
		echelle.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
		if (choisi < 0 && !manipule) camera.position.sub(controles.target).setLength(distanceCadre()).add(controles.target);
	}
	const observateur = new ResizeObserver(redimensionner);
	observateur.observe(toile);

	const ecran = new THREE.Vector3();

	const mesure = { images: 0, debut: -1, fini: false };
	// No GPU (software GL such as SwiftShader or llvmpipe): light mode from the first frame, no need to measure.
	const gl = renderer.getContext();
	const pilote = gl.getExtension('WEBGL_debug_renderer_info');
	if (pilote && /swiftshader|llvmpipe|softpipe|software/i.test(gl.getParameter(pilote.UNMASKED_RENDERER_WEBGL))) {
		renderer.setPixelRatio(1);
		composer.setPixelRatio(1);
		mesure.fini = true;
		opts.onlent();
	}

	// Judge the machine early: the intro costs as much as any later frame.
	function mesurer(t: number) {
		if (mesure.fini || !halo.enabled || t <= 0.2) return;
		if (mesure.debut < 0) {
			mesure.debut = t;
			return;
		}
		mesure.images++;
		if (mesure.images < 12) return;
		mesure.fini = true;
		if ((t - mesure.debut) / 12 > 1 / 30) opts.onlent();
	}

	// Waves: the scan plane sweeps down, the repair sphere grows; nodes switch when they are reached.
	function ondes(t: number) {
		uNuage.uScan.value = t < finScan ? 1 : 0;
		uNuage.uScanY.value = SCAN.haut - (t - (finScan - (SCAN.haut - SCAN.bas) / SCAN.vitesse)) * SCAN.vitesse;
		uNuage.uRepR.value = (t - repartir) * REPARATION;
		uNuage.uRep.value = uNuage.uRepR.value < RAYON * 2.2 ? 1 : 0;
		for (let i = 0; i < bascules.length; i++) {
			const e = etatA(bascules[i], t);
			if (e !== affiches[i]) dessinerNoeud(i, e, avecFlash && e !== 'neutre' ? bascules[i].t : null);
		}
		const n = finScan > 0 && t < finScan + 3 ? ids.filter((_, i) => types[i] === 'fait' && affiches[i] === 'conflit').length : null;
		if (n !== compte) {
			compte = n;
			opts.oncompte(n);
		}
	}

	// Search impulse: the comet runs along the arcs, flashing each node of the path as it passes.
	function avancerInflux(t: number) {
		if (!influx) return;
		const total = influx.longueurs.at(-1)!;
		const parcouru = Math.min(total, (t - influx.t0) * 190);
		const k = influx.longueurs.findIndex((l) => l >= parcouru);
		trace!.geometry.setDrawRange(0, (k < 0 ? influx.longueurs.length - 1 : k) + 1);
		while (influx.prochain < influx.arrets.length && influx.longueurs[influx.arrets[influx.prochain]] <= parcouru) {
			const i = ids.indexOf(cheminIds[influx.prochain++]);
			if (i < 0) continue;
			attribut('aFlash').setX(i, t);
			attribut('aFlash').needsUpdate = true;
		}
		const pos = geoComete.getAttribute('position') as THREE.BufferAttribute;
		for (let j = 0; j < COMETE; j++) {
			const s = Math.max(0, parcouru - j * 2.2);
			const m = Math.max(0, influx.longueurs.findIndex((l) => l >= s));
			pos.setXYZ(j, influx.points[m].x, influx.points[m].y, influx.points[m].z);
		}
		pos.needsUpdate = true;
		comete.visible = parcouru < total;
		if (!comete.visible) influx = null;
	}

	// Camera: fly to the selection, otherwise drift slowly until someone takes over.
	function voler(t: number) {
		if (vol) {
			const k = Math.min(1, (t - vol.t0) / 1.1);
			const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
			camera.position.lerpVectors(vol.de[0], vol.vers[0], e);
			controles.target.lerpVectors(vol.de[1], vol.vers[1], e);
			if (k === 1) vol = null;
		}
		controles.autoRotate = !opts.reduit && !manipule && tenu === 0 && choisi < 0 && !vol;
		controles.update();
	}

	// Each node is a real button laid over its neuron: hover label, focus ring, keyboard and tests for free.
	function placerBoutons() {
		const [l, h] = [toile.clientWidth, toile.clientHeight];
		for (let i = 0; i < boutons.length; i++) {
			const b = boutons[i];
			if (!b) continue;
			ecran.set(...positions[i]).project(camera);
			// With thousands of nodes, style writes dominate the frame: skip the buttons that did not move.
			const place = `translate(${Math.round(((ecran.x + 1) * l) / 2)}px, ${Math.round(((1 - ecran.y) * h) / 2)}px)`;
			if (places[i] === place) continue;
			places[i] = place;
			b.style.transform = place;
			b.style.zIndex = String(Math.round((1 - ecran.z) * 1e5));
			b.style.visibility = ecran.z < 1 ? '' : 'hidden';
			// Label goes left on the right side; the dead band in the middle stops it flipping back and forth.
			if (ecran.x > 0.15) b.classList.add('gauche');
			else if (ecran.x < -0.15) b.classList.remove('gauche');
		}
	}

	function image() {
		const t = maintenant();
		temps.value = t;
		mesurer(t);
		uNuage.uApparition.value = Math.min(1, opts.reduit ? 1 : t / intro);
		// The neurons are the product: they are there at once. Only the decorative outline takes its time to gather.
		uNoeuds.uVisible.value = Math.min(1, opts.reduit ? 1 : t / 0.35);
		ondes(t);
		avancerInflux(t);
		voler(t);
		composer.render(); // a disabled halo pass is skipped; OutputPass keeps colours identical in light mode
		placerBoutons();
	}
	renderer.setAnimationLoop(image);

	return {
		/** New graph: rebuild neurons and links. `boutons[i]` is the button of `noeuds[i]`. */
		donnees(noeuds: Noeud[], tousLiens: Lien[], lesBoutons: HTMLElement[]) {
			for (const o of [neurones, liens, proposes]) {
				if (!o) continue;
				scene.remove(o);
				o.geometry.dispose();
			}
			ids = noeuds.map((n) => n.id);
			types = noeuds.map((n) => n.type);
			positions = noeuds.map(placer);
			boutons = lesBoutons.slice(0, noeuds.length);
			places = [];
			isoles = isolesIds && new Set(isolesIds.map((id) => ids.indexOf(id)).filter((i) => i >= 0));
			affiches = noeuds.map(() => 'neutre');
			bascules = [];
			const geo = new THREE.BufferGeometry();
			geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions.flat()), 3));
			geo.setAttribute('aCouleur', new THREE.BufferAttribute(new Float32Array(noeuds.length * 3), 3));
			for (const [nom, val] of [['aTaille', 0], ['aForme', 0], ['aFlash', -99], ['aChoisi', 0]] as const) {
				geo.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(noeuds.length).fill(val), 1));
			}
			geo.setAttribute('aPhase', new THREE.BufferAttribute(Float32Array.from(noeuds, () => Math.random() * 6.28), 1));
			neurones = new THREE.Points(geo, matNoeuds);
			scene.add(neurones);
			noeuds.forEach((_, i) => dessinerNoeud(i, 'neutre', null));

			const index = new Map(ids.map((id, i) => [id, i]));
			const connus = tousLiens.filter((l) => index.has(l.source) && index.has(l.cible));
			const segments = (ls: Lien[]) =>
				new THREE.BufferGeometry().setFromPoints(ls.flatMap((l) => [l.source, l.cible].map((id) => new THREE.Vector3(...positions[index.get(id)!]))));
			const valides = connus.filter((l) => l.valide);
			liens = new THREE.LineSegments(segments(valides), matLiens);
			liens.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(valides.length * 6), 3));
			liens.userData.extremites = valides.map((l) => [index.get(l.source)!, index.get(l.cible)!]);
			const enAttente = connus.filter((l) => !l.valide);
			proposes = new THREE.LineSegments(segments(enAttente), matProposes);
			proposes.userData.extremites = enAttente.map((l) => [index.get(l.source)!, index.get(l.cible)!]);
			proposes.computeLineDistances();
			scene.add(liens, proposes);
			// A new graph keeps the current states and selection, without replaying any wave.
			choisi = choisiId === null ? -1 : ids.indexOf(choisiId);
			if (choisi >= 0) attribut('aChoisi').setX(choisi, 1);
			bascules = planifier(positions, affiches, ids.map((id) => derniers[id] ?? 'neutre'), null, maintenant());
			avecFlash = false;
			colorerLiens();
		},

		/** States to show. A change of `onde` to scan replays the scan; while `onde` is reparation, changes ripple from the selection. */
		etats(etats: Record<string, EtatNoeud>, onde: 'scan' | 'reparation' | null) {
			derniers = etats;
			const t = maintenant();
			const cibles = ids.map((id) => etats[id] ?? 'neutre');
			const scan = onde === 'scan' && derniereOnde !== 'scan';
			derniereOnde = onde;
			if (scan) {
				const depart = Math.max(t, 0.5);
				bascules = planifier(positions, affiches, cibles, ondeVers(-1, 'scan'), depart);
				avecFlash = !opts.reduit;
				finScan = opts.reduit ? -1 : depart + (SCAN.haut - SCAN.bas) / SCAN.vitesse;
				return;
			}
			const vise = bascules.map((b) => b.apres);
			if (vise.length === cibles.length && vise.every((e, i) => e === cibles[i])) return;
			bascules = planifier(positions, affiches, cibles, onde === 'reparation' ? ondeVers(choisi, 'reparation') : null, t);
			avecFlash = onde === 'reparation' && !opts.reduit;
			if (onde === 'reparation' && !opts.reduit) {
				uNuage.uRepO.value.fromArray(choisi >= 0 ? positions[choisi] : [0, 0, 0]);
				repartir = t;
			}
		},

		selection(id: string | null) {
			const avant = choisi;
			choisiId = id;
			choisi = id === null ? -1 : ids.indexOf(id);
			for (const i of [avant, choisi].filter((k) => k >= 0)) {
				attribut('aChoisi').setX(i, i === choisi ? 1 : 0);
				dessinerNoeud(i, affiches[i], null);
			}
			attribut('aChoisi').needsUpdate = true;
			colorerLiens();
			if (choisi >= 0) poserVol(new THREE.Vector3(...positions[choisi]), distanceCadre() * 0.55);
			else if (avant >= 0) poserVol(new THREE.Vector3(0, -6, 0), distanceCadre());
		},

		chemin(chemin: string[]) {
			if (trace) {
				scene.remove(trace);
				trace.geometry.dispose();
				trace = null;
			}
			influx = null;
			comete.visible = false;
			cheminIds = chemin.filter((id) => ids.includes(id));
			if (cheminIds.length < 2) return;
			// Arcs bow toward the centre of the brain, so a path between lobes dives through it.
			const points: THREE.Vector3[] = [];
			const arrets: number[] = [0];
			for (let k = 1; k < cheminIds.length; k++) {
				const a = new THREE.Vector3(...positions[ids.indexOf(cheminIds[k - 1])]);
				const b = new THREE.Vector3(...positions[ids.indexOf(cheminIds[k])]);
				const arc = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.3), b).getPoints(24);
				points.push(...(k === 1 ? arc : arc.slice(1)));
				arrets.push(points.length - 1);
			}
			const longueurs = points.map(() => 0);
			for (let i = 1; i < points.length; i++) longueurs[i] = longueurs[i - 1] + points[i].distanceTo(points[i - 1]);
			trace = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), matTrace);
			trace.frustumCulled = false;
			scene.add(trace);
			if (opts.reduit) return;
			trace.geometry.setDrawRange(0, 1);
			influx = { points, longueurs, arrets, t0: maintenant(), prochain: 0 };
		},

		/** Show these nodes and the links between them at full strength, dim the rest; null shows everything. */
		isoler(liste: string[] | null) {
			isolesIds = liste;
			isoles = liste && new Set(liste.map((id) => ids.indexOf(id)).filter((i) => i >= 0));
			ids.forEach((_, i) => dessinerNoeud(i, affiches[i], null));
			colorerLiens();
		},

		/** The link under a point of the page (client coordinates), or null. */
		lienSous(x: number, y: number) {
			const r = toile.getBoundingClientRect();
			pointeur.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
			rayon.setFromCamera(pointeur, camera);
			rayon.params.Line.threshold = RAYON * 0.025;
			const [touche] = rayon.intersectObjects([liens, proposes].filter((o) => o !== null), false);
			if (touche?.index === undefined) return null;
			const [a, b] = (touche.object.userData.extremites as [number, number][])[touche.index / 2];
			return { source: ids[a], cible: ids[b] };
		},

		/** A neuron is pointed at or focused: hold the rotation so it does not slide away. Calls come in pairs. */
		tenir(actif: boolean) {
			tenu = Math.max(0, tenu + (actif ? 1 : -1));
		},

		/** The decorative point cloud that draws the brain's outline, and the scan and repair bands in it. */
		silhouette(actif: boolean) {
			silhouette.visible = actif;
		},

		/** The neon halo (bloom): off unless asked for, and switched off again on a slow machine. */
		halo(actif: boolean) {
			halo.enabled = actif;
		},

		detruire() {
			renderer.setAnimationLoop(null);
			observateur.disconnect();
			controles.dispose();
			scene.traverse((o) => {
				if (!(o instanceof THREE.Points || o instanceof THREE.Line)) return;
				o.geometry.dispose();
				(o.material as THREE.Material).dispose();
			});
			composer.dispose();
			renderer.dispose();
		}
	};

	function colorerLiens() {
		if (!liens) return;
		const c = liens.geometry.getAttribute('color') as THREE.BufferAttribute;
		const [faible, actif] = [new THREE.Color(jeton('encre')).multiplyScalar(0.16), new THREE.Color(jeton('reparer'))];
		const eteint = faible.clone().multiplyScalar(0.25);
		(liens.userData.extremites as [number, number][]).forEach(([a, b], k) => {
			const col = isoles && !(isoles.has(a) && isoles.has(b)) ? eteint : a === choisi || b === choisi ? actif : faible;
			c.setXYZ(2 * k, col.r, col.g, col.b);
			c.setXYZ(2 * k + 1, col.r, col.g, col.b);
		});
		c.needsUpdate = true;
	}
}
