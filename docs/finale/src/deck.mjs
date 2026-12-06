// Builds ../brain-scan-finale.pptx. pptxgenjs is not a dependency of this repo: install it in a scratch folder, then
//   PPTX_SKILL=<folder of the pptx skill, for scripts/apply_theme.js> NODE_PATH=<scratch>/node_modules \
//     node deck.mjs img ../brain-scan-finale.pptx
// img/ holds screenshots of the live site (shots.mjs), cropped by hand, plus the logo, the dot ground and the QR code.
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const pptxgen = require('pptxgenjs');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const [IMG, OUT] = process.argv.slice(2);
if (!IMG || !OUT) throw new Error('usage: node deck.mjs <images dir> <output.pptx>');
const img = (n) => path.join(IMG, n + '.png');

const SITE = 'https://vibe-coding-arena-2.brainscan.workers.dev';
const DEMO = SITE + '/scan?corpus=vca&demo';

// The product's « Obsidienne » palette (cerveau/src/tokens.css). Dark ground, so lt1 is the dark one.
const THEME = {
	name: 'Brain Scan Obsidienne',
	headFontFace: 'Sora',
	bodyFontFace: 'Sora',
	colors: {
		lt1: '030F0C', dk1: 'ECF7F0', lt2: '0B1A17', dk2: '879A96',
		accent1: 'B9FA50', accent2: 'FC339B', accent3: 'FFB245', accent4: 'BAA4F9', accent5: '243632', accent6: '52706B',
		// Links sit on lime buttons only: PowerPoint paints linked text in this colour whatever the run says.
		hlink: '030F0C', folHlink: '030F0C'
	}
};
const MONO = 'JetBrains Mono';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Brain Scan · finale';
pres.author = 'Family Poulet';
pres.company = 'Family Poulet';
const C = pres.SchemeColor;
const K = { fond: C.background1, encre: C.text1, surface: C.background2, discret: C.text2, accord: C.accent1, conflit: C.accent2, reparer: C.accent3, machine: C.accent4, ligne: C.accent5 };

const X = 0.7, W = 11.93;
const entete = (tag) => [
	{ image: { path: img('logo'), x: X, y: 0.45, w: 0.38, h: 0.38 } },
	{ text: { text: 'Brain Scan', options: { x: 1.2, y: 0.42, w: 3, h: 0.44, margin: 0, fontSize: 17, bold: true, color: K.accord, valign: 'middle' } } },
	...(tag ? [{ text: { text: tag, options: { x: 8.2, y: 0.45, w: 3.4, h: 0.38, margin: 0, fontFace: MONO, fontSize: 11, color: K.reparer, align: 'right', valign: 'middle', charSpacing: 2 } } }] : [])
];
const numero = { x: 11.75, y: 0.45, w: 0.88, h: 0.38, fontFace: MONO, fontSize: 11, color: K.discret, align: 'right' };
const titre = (y, h, fontSize, valign) => ({ placeholder: { options: { name: 'title', type: 'title', x: X, y, w: W, h, margin: 0, fontSize, bold: true, color: K.encre, align: 'left', valign }, text: '' } });

pres.defineSlideMaster({
	title: 'OUVERTURE',
	background: { path: img('fond') },
	objects: [
		...entete(),
		{ placeholder: { options: { name: 'title', type: 'title', x: X, y: 1.7, w: 7.4, h: 2.5, margin: 0, fontSize: 46, bold: true, color: K.encre, align: 'left', valign: 'bottom' }, text: '' } },
		{ placeholder: { options: { name: 'body', type: 'body', x: X, y: 4.45, w: 7.4, h: 0.6, margin: 0, fontSize: 22, color: K.discret, align: 'left', valign: 'top' }, text: '' } }
	]
});
pres.defineSlideMaster({ title: 'CONTENU', background: { path: img('fond') }, objects: [...entete(), titre(1.2, 1.15, 32, 'top')], slideNumber: numero });
pres.defineSlideMaster({ title: 'ANNEXE', background: { path: img('fond') }, objects: [...entete('ANNEXE · QUESTIONS DU JURY'), titre(1.2, 0.7, 28, 'top')], slideNumber: numero });

// Helpers: every free text box is a real text box with no inner padding, so it aligns with shapes.
const t = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, valign: 'top', color: K.encre, ...o });
const mono = (s, text, o) => t(s, text, { fontFace: MONO, fontSize: 12, color: K.discret, charSpacing: 1.5, ...o });
const carte = (s, x, y, w, h, o = {}) => s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: K.surface }, line: { color: K.ligne, width: 1 }, ...o });
const different = (s, x, y, d = 0.7) => s.addShape(pres.ShapeType.mathNotEqual, { x, y, w: d, h: d, fill: { color: K.conflit }, line: { color: K.conflit, width: 0 }, objectName: 'Différent de' });
const bouton = (s, texte, url, x, y, w, o = {}) =>
	s.addText([{ text: texte, options: { hyperlink: { url, tooltip: url } } }], {
		shape: pres.ShapeType.roundRect, rectRadius: 0.3, x, y, w, h: 0.62, margin: 0, align: 'center', valign: 'middle',
		fontSize: 16, bold: true, color: K.fond, fill: { color: K.accord }, line: { color: K.accord, width: 0 }, ...o
	});
const cadre = (s, nom, x, y, w, h, alt) => {
	s.addImage({ path: img(nom), x, y, w, h, altText: alt });
	s.addShape(pres.ShapeType.rect, { x, y, w, h, fill: { type: 'none' }, line: { color: K.ligne, width: 1 } });
};

let section = 'Pitch (5 min)';
pres.addSection({ title: section });
const diapo = (masterName, titreTexte, notes) => {
	const s = pres.addSlide({ masterName, sectionTitle: section });
	s.addText(titreTexte, { placeholder: 'title' });
	if (notes) s.addNotes(notes);
	return s;
};

// 1. Ouverture ---------------------------------------------------------------------------------------------------
{
	const s = diapo('OUVERTURE', 'Votre entreprise\nse contredit.', '[0:00 → 0:10] « Dans chaque entreprise, deux pages finissent par dire deux choses différentes. Et l’IA répète la mauvaise. »');
	s.addText('Et son IA répète la mauvaise version.', { placeholder: 'body' });
	s.addImage({ path: img('cerveau'), x: 7.75, y: 1.55, w: 5.3, h: 3.73, altText: 'Le cerveau Brain Scan : chaque point est une règle, les points magenta sont des contradictions' });
	mono(s, 'FAMILY POULET · VIBE CODING ARENA II · COMPANY BRAIN', { x: X, y: 6.55, w: 9, h: 0.3 });
}

// 2. Problème : Air Canada ----------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', '2024 : le chatbot d’Air Canada\ncontredit le site d’Air Canada',
		'[0:10 → 0:30] « En 2024, le chatbot d’Air Canada a contredit la propre page d’Air Canada. Un client l’a cru. Air Canada a plaidé que son chatbot était une entité à part. Le tribunal a refusé : 812 dollars. L’entreprise répond de ce que dit son IA. »\nSource : Moffatt v. Air Canada, 2024 BCCRT 149, §15, §17, §44.');
	const y = 2.7, h = 2.15, w = 5.25;
	const bulle = (x, label, phrase, citation) => {
		carte(s, x, y, w, h);
		mono(s, label, { x: x + 0.35, y: y + 0.3, w: w - 0.7, h: 0.3, color: K.conflit });
		t(s, phrase, { x: x + 0.35, y: y + 0.7, w: w - 0.7, h: 0.85, fontSize: 20, bold: true });
		mono(s, citation, { x: x + 0.35, y: y + 1.62, w: w - 0.7, h: 0.3, fontSize: 11, charSpacing: 0 });
	};
	bulle(X, 'LE CHATBOT RÉPOND', 'Tarif deuil : demandez-le après le voyage, sous 90 jours.', '« within 90 days of the date your ticket was issued »');
	bulle(X + W - w, 'LA PAGE DU SITE DIT', 'Le tarif deuil ne s’applique pas après le voyage.', '« does not apply » une fois le voyage fait');
	different(s, X + W / 2 - 0.4, y + h / 2 - 0.4, 0.8);
	t(s, '812,02 $ CA', { x: X, y: 5.3, w: 5.25, h: 0.95, fontSize: 50, bold: true, color: K.conflit });
	t(s, 'Le tribunal fait payer Air Canada : l’entreprise répond de ce que dit son IA.', { x: 6.2, y: 5.42, w: 6.43, h: 0.85, fontSize: 20 });
	mono(s, 'MOFFATT V. AIR CANADA, 2024 BCCRT 149', { x: X, y: 6.6, w: 8, h: 0.28, fontSize: 11 });
}

// 3. Problème, ici même -------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Ici même, ce week-end :\n26 pages lues, 3 contradictions',
		'[0:30 → 0:45] « On a passé Brain Scan sur vos propres règles : le règlement, la FAQ, la page du jury, le brief. Trois contradictions. Où déposer le projet : page d’équipe ou par mail ? »\nLes 26 pages sont les 26 passages cités des 4 documents officiels, lus le 5 déc.');
	const lignes = [
		['Où déposer le projet ?', 'page d’équipe', 'Règlement', 'par mail', 'FAQ'],
		['Qui passe après un duel ?', 'le mieux noté', 'Règlement', 'la majorité du jury', 'Brief d’ouverture'],
		['Qui désigne les repêchés ?', 'présidents et mentors', 'Règlement', 'les jurys de battle', 'Brief d’ouverture']
	];
	lignes.forEach(([q, a, sa, b, sb], i) => {
		const y = 2.65 + i * 1.2;
		if (i) s.addShape(pres.ShapeType.line, { x: X, y: y - 0.2, w: W, h: 0, line: { color: K.ligne, width: 1 } });
		t(s, q, { x: X, y, w: 3.9, h: 0.8, fontSize: 20, bold: true, valign: 'middle' });
		const valeur = (x, v, src) => {
			t(s, v, { x, y, w: 3.3, h: 0.5, fontFace: MONO, fontSize: 17, bold: true, color: K.conflit, valign: 'middle' });
			mono(s, src.toUpperCase(), { x, y: y + 0.52, w: 3.3, h: 0.28, fontSize: 11 });
		};
		valeur(4.85, a, sa);
		different(s, 8.45, y + 0.15, 0.5);
		valeur(9.33, b, sb);
	});
	t(s, 'Et l’IA, laquelle répète-t-elle ?', { x: X, y: 6.3, w: W, h: 0.5, fontSize: 20, color: K.discret });
}

// 4. Solution -----------------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Brain Scan : le garde-fou\nentre vos documents et vos IA',
		'[0:45 → 1:00] « Brain Scan voit où vos documents se contredisent, empêche votre IA de répondre sur ces points, fait trancher un humain, puis répare tout ce qui en dépend. L’IA propose, le code vérifie, l’humain tranche. » Puis : « Je vous montre. »');
	const etapes = [
		['1', 'Voir', K.conflit, 'Les contradictions s’allument. Là, l’IA refuse de répondre.', 'refus', 'Dans le produit : « Je ne réponds pas : 5 pages se contredisent »'],
		['2', 'Trancher', K.reparer, 'Un humain choisit la bonne valeur. Jamais l’IA.', 'choix', 'Dans le produit : « page d’équipe » retenue, « par mail » écartée'],
		['3', 'Réparer', K.accord, 'La page est corrigée. L’IA répond enfin, avec sa source.', 'reponse', 'Dans le produit : la réponse « page d’équipe », source Règlement']
	];
	const w = 3.75, pas = (W - 3 * w) / 2 + w;
	etapes.forEach(([n, verbe, couleur, texte, image, alt], i) => {
		const x = X + i * pas;
		t(s, [{ text: n + '  ', options: { fontFace: MONO, color: K.discret, fontSize: 20 } }, { text: verbe, options: { color: couleur } }], { x, y: 2.6, w, h: 0.6, fontSize: 30, bold: true, valign: 'middle' });
		t(s, texte, { x, y: 3.3, w, h: 0.95, fontSize: 16 });
		cadre(s, image, x, 4.4, w, w / 2.664, alt);
	});
	t(s, 'L’IA propose, le code vérifie, l’humain tranche.', { x: X, y: 6.42, w: W, h: 0.45, fontSize: 18, color: K.discret });
}

// 5. Démo ---------------------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Démo',
		'[1:00 → 3:20] Cliquer « Lancer la démo », puis flèche → pour avancer. Sur le site : cliquer FR en haut à droite si l’interface est en anglais.\n1. Le cerveau des règles du hackathon, points magenta = contradictions (15 s).\n2. « Où déposer le projet ? » : l’assistant refuse (20 s).\n3. Un humain choisit « page d’équipe » ; la page fautive est corrigée, vérifiée par le code (25 s).\n4. Même question : réponse avec sa source (15 s).\n5. « Air Canada, en direct » → Trouver les contradictions (~10 s) → poser « Can I apply for the bereavement fare after my flight? » : refus (45 s). Si l’IA est lente : rester sur l’étape 4.\n6. « Une IA extérieure » → « Interroger comme un agent » : même refus pour un agent (20 s). Il lit le cerveau publié, pas la session de la démo.');
	s.addImage({ path: img('produit'), x: X, y: 2.0, w: 8.3, h: 4.67, // pptxgenjs writes an image's link unescaped into the XML: the & must be escaped here.
		hyperlink: { url: DEMO.replace('&', '&amp;'), tooltip: 'Lancer la démo' }, altText: 'Brain Scan sur les règles du hackathon : le cerveau, 3 contradictions en magenta, et l’assistant qui refuse de répondre' });
	s.addShape(pres.ShapeType.rect, { x: X, y: 2.0, w: 8.3, h: 4.67, fill: { type: 'none' }, line: { color: K.ligne, width: 1 } });
	const x = 9.35, w = 3.28;
	bouton(s, 'Lancer la démo', DEMO, x, 2.0, w, { h: 0.8, fontSize: 19 });
	mono(s, 'ENSUITE', { x, y: 3.25, w, h: 0.28, fontSize: 11 });
	bouton(s, 'Air Canada, en direct', SITE + '/coller?cas=air-canada', x, 3.62, w, { fontSize: 14 });
	bouton(s, 'Une IA extérieure', SITE + '/connecter?corpus=vca', x, 4.42, w, { fontSize: 14 });
	mono(s, 'vibe-coding-arena-2\n.brainscan.workers.dev', { x, y: 6.05, w, h: 0.6, fontSize: 11, charSpacing: 0, color: K.accord });
}

// 6. Preuve -------------------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Pas qu’une démo : le vrai manuel\nde GitLab se contredit aussi',
		'[3:20 → 3:30] Se montre presque sans commentaire : « Sur le vrai manuel public de GitLab : même repas d’équipe, 100 dollars dans une page, 80 dans une autre. Même Wikipédia se contredit. »\nSources : pages du manuel GitLab liées depuis le produit ; Semnani et al., EMNLP 2025.');
	const nombre = (x, v, src) => {
		t(s, [{ text: v, options: { fontSize: 80, bold: true, color: K.conflit } }, { text: ' USD', options: { fontSize: 26, bold: true, color: K.conflit } }], { x, y: 2.75, w: 3.4, h: 1.3, valign: 'bottom' });
		mono(s, src, { x, y: 4.2, w: 3.4, h: 0.55, fontSize: 11 });
	};
	nombre(X, '100', 'NAVAN PURCHASING CARD');
	different(s, 4.05, 3.15, 0.75);
	nombre(5.1, '80', 'GLOBAL TRAVEL AND\nEXPENSE POLICY');
	t(s, 'Même repas d’équipe, deux plafonds par personne.', { x: X, y: 5.2, w: 7.6, h: 0.5, fontSize: 20 });
	bouton(s, 'Scanner GitLab', SITE + '/scan?corpus=gitlab', X, 6.0, 2.7, { fontSize: 14 });
	carte(s, 8.88, 2.7, 3.75, 3.92);
	t(s, '3,3 %', { x: 9.2, y: 3.0, w: 3.1, h: 0.95, fontSize: 50, bold: true, color: K.accord });
	t(s, 'Au moins. La part des faits de Wikipédia en anglais qui en contredisent un autre.', { x: 9.2, y: 4.1, w: 3.1, h: 1.6, fontSize: 16 });
	mono(s, 'EMNLP 2025', { x: 9.2, y: 6.0, w: 3.1, h: 0.28, fontSize: 11 });
}

// 7. Marché -------------------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Pourquoi maintenant',
		'[3:30 → 3:45] « En France, plus d’un salarié sur deux utilise déjà l’IA générative au travail, et six grandes entreprises sur dix l’ont organisée, presque deux fois plus qu’il y a un an. Elles paient pour brancher ces IA sur leurs documents : Glean a triplé son revenu en quinze mois. Et depuis l’affaire Air Canada, c’est l’entreprise qui répond de ce que dit son IA. »\nNe PAS dire « 18 % des entreprises » ni « la loi oblige à vérifier les documents ».');
	const w = 5.82, h = 1.72;
	const tuile = (i, dessin, texte) => {
		const x = X + (i % 2) * (W - w), y = 2.1 + Math.floor(i / 2) * (h + 0.28);
		carte(s, x, y, w, h);
		dessin(x + 0.35, y + 0.22);
		t(s, texte, { x: x + 0.35, y: y + 1.0, w: w - 0.7, h: 0.6, fontSize: 14, color: K.discret });
	};
	const gros = (texte, couleur = K.accord) => (x, y) => t(s, texte, { x, y, w: w - 0.7, h: 0.72, fontSize: 38, bold: true, color: couleur, valign: 'middle' });
	tuile(0, gros('54 %'), 'des salariés en France utilisent déjà l’IA générative au travail');
	tuile(1, (x, y) => {
		t(s, '33 %', { x, y, w: 1.75, h: 0.72, fontSize: 38, bold: true, color: K.discret, valign: 'middle' });
		s.addShape(pres.ShapeType.rightArrow, { x: x + 1.85, y: y + 0.2, w: 0.7, h: 0.32, fill: { color: K.accord }, line: { color: K.accord, width: 0 }, objectName: 'devient' });
		t(s, '58 %', { x: x + 2.75, y, w: 2, h: 0.72, fontSize: 38, bold: true, color: K.accord, valign: 'middle' });
	}, 'des entreprises de 250 salariés ou plus ont organisé l’usage de l’IA, en un an');
	tuile(2, gros('300 M$'), 'par an pour Glean, l’assistant d’entreprise : trois fois plus en quinze mois');
	tuile(3, gros('2 août 2026', K.reparer), 'l’Europe encadre les chatbots (règlement sur l’IA, article 50)');
	t(s, 'Les entreprises branchent des IA sur leurs documents, et répondent de ce qu’elles disent.', { x: X, y: 6.12, w: W, h: 0.4, fontSize: 17 });
	mono(s, 'CEGOS, AVRIL 2026 · INSEE PREMIÈRE N° 2120 · TECHCRUNCH, 28 MAI 2026 · RÈGLEMENT (UE) SUR L’IA', { x: X, y: 6.68, w: W, h: 0.26, fontSize: 10, charSpacing: 1 });
}

// 8. Positionnement -----------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Les autres répondent ou signalent.\nBrain Scan répare',
		'[3:45 → 4:05] « Copilot, Glean ou Dust répondent. Fini, Denser ou Shelf signalent les contradictions à une équipe. Brain Scan va au bout : pour n’importe quelle IA de l’entreprise, il refuse tant qu’un humain n’a pas tranché, puis il retrouve qui a déjà reçu la réponse fausse. »\nNe pas dire que nous sommes les seuls à être neutres (Shelf vise la même place). Détail : annexe « Concurrents ».');
	const w = 3.75, pas = (W - 3 * w) / 2 + w, bas = 5.45;
	const marche = (i, h, verbe, noms) => {
		const x = X + i * pas;
		carte(s, x, bas - h, w, h);
		t(s, verbe, { x: x + 0.35, y: bas - h + 0.3, w: w - 0.7, h: 0.5, fontSize: 24, bold: true });
		mono(s, noms, { x: x + 0.35, y: bas - h + 0.88, w: w - 0.7, h: 0.3, fontSize: 13, charSpacing: 0 });
	};
	marche(0, 1.5, 'Ils répondent', 'Copilot · Glean · Dust');
	marche(1, 2.15, 'Ils signalent', 'Fini · Denser · Shelf');
	const x = X + 2 * pas, h = 2.8;
	carte(s, x, bas - h, w, h, { fill: { color: K.accord }, line: { color: K.accord, width: 0 } });
	t(s, 'Brain Scan', { x: x + 0.35, y: bas - h + 0.3, w: w - 0.7, h: 0.5, fontSize: 24, bold: true, color: K.fond });
	t(s, ['refuse', 'fait trancher', 'répare', 'prévient'].map((v, i, a) => ({ text: v, options: { breakLine: i < a.length - 1 } })), { x: x + 0.35, y: bas - h + 0.95, w: w - 0.7, h: 1.6, fontSize: 18, bold: true, color: K.fond, paraSpaceAfter: 3 });
	const preuve = (x, label, texte) => {
		mono(s, label, { x, y: 5.85, w: 5.6, h: 0.28, color: K.accord, fontSize: 11 });
		t(s, texte, { x, y: 6.17, w: 5.6, h: 0.7, fontSize: 15 });
	};
	preuve(X, 'LE REÇU', 'Chaque réponse est enregistrée : on sait qui a reçu quoi.');
	preuve(X + W - 5.6, 'LE REFUS, POUR TOUTES LES IA', 'Une API et un serveur MCP : tout assistant reçoit le même refus.');
}

// 9. Modèle économique --------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Un scan gratuit, puis un abonnement',
		'[4:05 → 4:25] « On entre par un scan gratuit de vos pages publiques. Ensuite, un abonnement selon le nombre de pages surveillées : notre hypothèse, de 199 à 990 € par mois. 199 €, c’est un dixième de ce que coûte Copilot pour cent salariés. Premiers clients : les entreprises de 250 à 5 000 salariés qui ont déjà un chatbot en ligne, parce que leurs pages sont publiques. »\nLe prix est une hypothèse : aucun client interrogé. Le dire tel quel.');
	const y = 2.1, h = 2.05;
	const offre = (x, w, prix, nom, detail, fort) => {
		carte(s, x, y, w, h, fort ? { line: { color: K.accord, width: 2 } } : {});
		mono(s, nom, { x: x + 0.3, y: y + 0.25, w: w - 0.6, h: 0.28, fontSize: 11, color: fort ? K.accord : K.discret });
		t(s, prix, { x: x + 0.3, y: y + 0.6, w: w - 0.6, h: 0.65, fontSize: fort ? 30 : 28, bold: true, color: fort ? K.accord : K.encre, valign: 'middle' });
		t(s, detail, { x: x + 0.3, y: y + 1.32, w: w - 0.6, h: 0.6, fontSize: 13, color: K.discret });
	};
	const fleche = (x) => s.addShape(pres.ShapeType.chevron, { x, y: y + h / 2 - 0.18, w: 0.24, h: 0.36, fill: { color: K.ligne }, line: { color: K.ligne, width: 0 } });
	offre(X, 3.1, '0 €', 'ENTRÉE : LE SCAN', '« N contradictions chez vous »');
	fleche(3.93);
	offre(4.3, 5.0, '199 à 990 € / mois', 'ENSUITE : LE GARDE-FOU', 'selon le nombre de pages surveillées · hypothèse à tester', true);
	fleche(9.43);
	offre(9.8, 2.83, 'Sur devis', 'PLUS TARD', 'hébergement dédié, pour une IA souveraine');
	const bloc = (x, label, texte) => {
		mono(s, label, { x, y: 4.6, w: 5.6, h: 0.28, fontSize: 11, color: K.accord });
		t(s, texte, { x, y: 4.95, w: 5.6, h: 1.1, fontSize: 16 });
	};
	bloc(X, 'QUI PAIE', 'L’équipe qui déploie l’IA et en répond : support, informatique, RH.');
	bloc(X + W - 5.6, 'PREMIERS CLIENTS', 'Les entreprises de 250 à 5 000 salariés qui ont un chatbot en ligne : leurs pages sont publiques, on arrive avec la preuve.');
	t(s, '199 € : un dixième du prix de Copilot pour 100 salariés.', { x: X, y: 6.35, w: W, h: 0.45, fontSize: 18, bold: true, color: K.accord });
}

// 10. Équipe ------------------------------------------------------------------------------------------------------
{
	const s = diapo('CONTENU', 'Family Poulet',
		'[4:25 → 4:40] « Nous sommes Family Poulet. Tout ce que vous avez vu a été construit ici, en un week-end, et c’est déjà en ligne. »\nRôles à confirmer par l’équipe avant de monter sur scène.');
	const membres = [['R', 'Rayane', 'Le cerveau : la 3D et le design'], ['O', 'Oussama', 'Le moteur : les données et la recherche'], ['M', 'Mirac', 'L’IA et la mise en ligne']];
	const w = 3.75, pas = (W - 3 * w) / 2 + w;
	membres.forEach(([lettre, nom, role], i) => {
		const x = X + i * pas;
		s.addText(lettre, { shape: pres.ShapeType.ellipse, x, y: 2.5, w: 1.3, h: 1.3, margin: 0, align: 'center', valign: 'middle', fontSize: 40, bold: true, color: K.accord, fill: { color: K.surface }, line: { color: K.conflit, width: 3 }, objectName: 'Pastille ' + nom });
		t(s, nom, { x, y: 4.1, w, h: 0.55, fontSize: 26, bold: true });
		t(s, role, { x, y: 4.72, w, h: 0.8, fontSize: 16, color: K.discret });
	});
	t(s, 'Construit ici, en un week-end. Plus de 180 commits. Déjà en ligne.', { x: X, y: 5.95, w: W, h: 0.5, fontSize: 20 });
}

// 11. Conclusion --------------------------------------------------------------------------------------------------
{
	const s = diapo('OUVERTURE', 'Combien de\ncontradictions\nchez vous ?',
		'[4:40 → 5:00] « Brain Scan : refuser, trancher, réparer. On l’a fait en un week-end ; imaginez-le branché sur vos documents. Scannez le code : combien de contradictions chez vous ? » Finir sur la question, puis se taire.');
	s.addText('Scan gratuit, sans compte.', { placeholder: 'body' });
	bouton(s, 'Lancer la démo', DEMO, X, 5.4, 3.1, { h: 0.75, fontSize: 18 });
	mono(s, 'vibe-coding-arena-2.brainscan.workers.dev', { x: X, y: 6.5, w: 8, h: 0.3, fontSize: 13, charSpacing: 0, color: K.accord });
	s.addImage({ path: img('qr'), x: 8.85, y: 1.75, w: 3.78, h: 3.78, altText: 'QR code vers vibe-coding-arena-2.brainscan.workers.dev' });
	mono(s, 'SCANNEZ : LE SITE EST EN LIGNE', { x: 8.85, y: 5.7, w: 3.78, h: 0.28, fontSize: 11, align: 'center' });
}

// Annexes ---------------------------------------------------------------------------------------------------------
section = 'Annexes (questions du jury)';
pres.addSection({ title: section });
const HEX = THEME.colors;
{
	const s = diapo('ANNEXE', 'Concurrents : ce qu’ils font, ce qu’ils ne font pas', 'À ouvrir si le jury demande « Glean ou Copilot ne le font pas déjà ? » ou « Et Fini, Denser, Shelf ? ». Décrits d’après leurs propres pages, lues le 6 déc. 2026 ; aucun n’a été essayé.');
	const tete = (text) => ({ text, options: { bold: true, color: K.encre, fill: { color: K.surface }, fontSize: 13 } });
	const c = (text, couleur = K.encre, bold = false) => ({ text, options: { color: couleur, bold, fontSize: 13 } });
	const rows = [
		[tete(''), tete('Assistants\nCopilot · Glean · Dust'), tete('Détecteurs\nFini · Denser · Shelf'), tete('Brain Scan')],
		[c('Répond avec la source', K.encre, true), c('oui'), c('dans leur propre chatbot', K.discret), c('oui', K.accord, true)],
		[c('Signale la contradiction à un humain', K.encre, true), c('non', K.discret), c('oui'), c('oui', K.accord, true)],
		[c('Refuse tant qu’un humain n’a pas tranché', K.encre, true), c('non', K.discret), c('Fini seul, dans son chatbot', K.discret), c('oui, pour toute IA', K.accord, true)],
		[c('Se branche sur n’importe quelle IA (API, MCP)', K.encre, true), c('ce sont les IA', K.discret), c('Shelf le vise, sans détail public', K.discret), c('oui', K.accord, true)],
		[c('Retrouve qui a reçu l’ancienne réponse', K.encre, true), c('non', K.discret), c('aucun', K.discret), c('oui', K.accord, true)]
	];
	s.addTable(rows, { x: X, y: 2.15, w: W, colW: [4.2, 2.6, 2.83, 2.3], rowH: [0.75, 0.62, 0.62, 0.62, 0.62, 0.62], border: { type: 'solid', pt: 1, color: HEX.accent5 }, valign: 'middle', margin: [0, 0.12, 0, 0.12], objectName: 'Comparaison des concurrents' });
	mono(s, 'D’APRÈS LEURS PAGES PUBLIQUES, LUES LE 6 DÉC. 2026. AUCUN N’A ÉTÉ ESSAYÉ.', { x: X, y: 6.35, w: W, h: 0.28, fontSize: 10, charSpacing: 1 });
}
{
	const s = diapo('ANNEXE', 'Coûts et tenue en charge, mesurés le 6 décembre', 'À ouvrir sur « Combien vous coûte un scan ? » ou « Vous tenez 5 000 pages ? ». Le coût d’un scan est un encadrement calculé à partir d’un scan réel, pas un relevé.');
	const w = 5.82, h = 1.6;
	[
		['445 tokens', 'par question posée à l’assistant : moins d’un centime, réponse en 0,7 à 1,5 s'],
		['44 s · 0,03 $', 'pour lire 4 pages réelles de GitLab (0,09 $ au pire)'],
		['11 $ au pire', 'la première lecture de 500 pages ; ensuite, seules les pages modifiées sont relues'],
		['88 ms', 'pour trouver 500 contradictions parmi 25 000 règles fabriquées']
	].forEach(([n, texte], i) => {
		const x = X + (i % 2) * (W - w), y = 2.15 + Math.floor(i / 2) * (h + 0.28);
		carte(s, x, y, w, h);
		t(s, n, { x: x + 0.35, y: y + 0.2, w: w - 0.7, h: 0.6, fontSize: 30, bold: true, color: K.accord, valign: 'middle' });
		t(s, texte, { x: x + 0.35, y: y + 0.88, w: w - 0.7, h: 0.6, fontSize: 13, color: K.discret });
	});
	t(s, 'À 5 000 pages, le cerveau pèse 43 Mo : il faudra le garder côté serveur. Ce n’est pas encore fait.', { x: X, y: 6.15, w: W, h: 0.45, fontSize: 16, color: K.reparer });
}
{
	const s = diapo('ANNEXE', 'Ce que Brain Scan ne fait pas encore', 'À dire nous-mêmes si on nous pousse : le jury préfère une limite avouée à une limite découverte.');
	[
		'Aucun client interrogé : la cible et le prix sont des hypothèses.',
		'Les envois aux personnes sont simulés, et marqués comme tels.',
		'Pas de connecteur Notion, Confluence ou SharePoint : fichiers PDF, .md, .txt ou texte collé.',
		'Pas encore branché sur un vrai chatbot : notre serveur MCP est en ligne, Intercom en accepte.',
		'Un filet, pas une garantie : 4 ou 5 contradictions trouvées sur 5 selon les lectures.'
	].forEach((texte, i) => {
		const y = 2.2 + i * 0.85;
		s.addShape(pres.ShapeType.diamond, { x: X, y: y + 0.12, w: 0.26, h: 0.26, fill: { type: 'none' }, line: { color: K.reparer, width: 2 } });
		t(s, texte, { x: X + 0.55, y, w: W - 0.55, h: 0.5, fontSize: 17, valign: 'middle' });
	});
}
{
	const s = diapo('ANNEXE', 'Sources, ouvertes le 6 décembre 2026', 'Liste complète avec les liens : docs/pitch-marche-positionnement-modele.md, section 8.');
	const sources = [
		['Air Canada', 'Moffatt v. Air Canada, 2024 BCCRT 149 (canlii.org)'],
		['54 % des salariés', 'Cegos, communiqué du 21 avril 2026 (502 salariés interrogés)'],
		['33 % → 58 %, 18 %', 'Insee Première n° 2120, juillet 2026'],
		['Glean, 300 M$', 'TechCrunch, 28 mai 2026'],
		['Article 50', 'Règlement (UE) sur l’IA ; FAQ de la Commission européenne'],
		['3,3 % de Wikipédia', 'Semnani et al., EMNLP 2025 (arxiv.org/abs/2509.23233)'],
		['GitLab, 100 et 80 USD', 'Manuel public de GitLab, pages liées depuis le produit'],
		['Prix de Copilot', 'Page de prix Microsoft France : 18,20 € HT par utilisateur et par mois'],
		['Concurrents', 'Pages publiques de Glean, Dust, Guru, Notion, Fini, Denser, Shelf'],
		['MCP', 'blog.modelcontextprotocol.io, 9 déc. 2025 ; aide d’Intercom']
	];
	const rows = sources.map(([a, b]) => [{ text: a, options: { bold: true, color: K.accord, fontSize: 12 } }, { text: b, options: { color: K.encre, fontSize: 12 } }]);
	s.addTable(rows, { x: X, y: 2.1, w: W, colW: [3.2, 8.73], rowH: 0.42, border: { type: 'none' }, valign: 'middle', margin: [0, 0.1, 0, 0], objectName: 'Sources' });
}

await pres.writeFile({ fileName: OUT });
await applyTheme(OUT, THEME);
console.log('écrit', OUT);
