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
