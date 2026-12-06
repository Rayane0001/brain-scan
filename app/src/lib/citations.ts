/** A text cut into plain and quoted pieces, so every quote the brain relies on can be highlighted where it stands. */
export function decouperCitations(texte: string, citations: string[]): { texte: string; cite: boolean }[] {
	const places = citations
		.map((c) => ({ debut: texte.indexOf(c), fin: texte.indexOf(c) + c.length }))
		.filter((p) => p.debut >= 0)
		.sort((a, b) => a.debut - b.debut);
	const morceaux: { texte: string; cite: boolean }[] = [];
	let i = 0;
	for (const p of places) {
		if (p.debut < i) continue; // overlaps a quote already marked
		if (p.debut > i) morceaux.push({ texte: texte.slice(i, p.debut), cite: false });
		morceaux.push({ texte: texte.slice(p.debut, p.fin), cite: true });
		i = p.fin;
	}
	if (i < texte.length) morceaux.push({ texte: texte.slice(i), cite: false });
	return morceaux;
}

// Where a sentence or a flattened list item ends, in prose or in Markdown turned to plain text.
const BORD = /[.!?](?=\s|$)|\s[-*•]\s|\*\*|\n/g;

/** The sentence that holds a quote, cut around it: a value reads at a glance with just enough context. */
export function phrase(texte: string, citation: string, max = 160): [string, string, string] {
	const i = texte.indexOf(citation);
	if (i < 0) throw new Error(`Citation absente du passage : « ${citation} »`);
	const j = i + citation.length;
	const debut = Math.max(0, ...[...texte.slice(0, i).matchAll(BORD)].map((m) => m.index + m[0].length));
	const fin = [...texte.slice(j).matchAll(BORD)][0];
	const arret = fin ? j + fin.index + (/^[.!?]$/.test(fin[0]) ? 1 : 0) : texte.length;
	const avant = texte.slice(debut, i).trimStart();
	const apres = texte.slice(j, arret).trimEnd();
	return [
		avant.length > max ? `… ${avant.slice(-max).replace(/^\S*\s/, '')}` : avant,
		citation,
		apres.length > max ? `${apres.slice(0, max).replace(/\s\S*$/, '')} …` : apres
	];
}
