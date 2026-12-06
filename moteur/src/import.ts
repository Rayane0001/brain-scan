import type { Section } from './types';

// Markdown wiki → sections. Pure: the command in scripts/importer.ts does the files and the hashing.

const slug = (texte: string) =>
	texte
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

// Contest rule 9.4 and plain decency: no personal data leaves the import. Done line by line, so line numbers hold.
const anonymiser = (ligne: string) =>
	ligne.replace(/(?<![\w.+-])[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[adresse retirée]').replace(/(^|[\s(\[])@[a-z0-9][\w.-]*/gi, '$1[@ retiré]');

/** Wiki markup is noise on screen: Hugo shortcodes, bold, deep headings go; a link keeps its text. Backticks stay: they open code blocks. */
const nettoyer = (ligne: string) =>
	ligne
		.replace(/\{\{[%<].*?[%>]\}\}/g, '')
		.replace(/\[([^[\]]+)\]\([^)]*\)/g, '$1')
		.replace(/\*\*/g, '')
		.replace(/^#{5,6} +/, '');

/**
 * One section per heading (levels 1 to 4), headings inside code blocks ignored.
 * The url points at the section's lines (`#L12-L20`, as GitHub and GitLab show them),
 * so every quote can be checked on its page in one click.
 */
export function decouper(fichier: string, markdown: string, base: string, commit: string): Section[] {
	const lignes = markdown.split('\n').map((l) => nettoyer(anonymiser(l)));
	// Front matter (Hugo, Jekyll, Docusaurus): its title names the page, its lines are not content.
	const fm = lignes[0] === '---' ? lignes.indexOf('---', 1) : -1;
	const entete = fm > 0 ? lignes.slice(1, fm) : [];
	const titreFm = entete
		.map((l) => (l.startsWith('title:') ? l.slice(6).trim().replace(/^["']|["']$/g, '') : undefined))
		.find(Boolean);
	const corps = fm + 1;
	const page =
		titreFm ||
		lignes
			.slice(corps)
			.find((l) => /^# /.test(l))
			?.slice(2)
			.trim() ||
		fichier.replace(/\.md$/, '');
	const titres: { titre: string; debut: number }[] = [{ titre: page, debut: corps }];
	let code = false;
	lignes.forEach((l, i) => {
		if (i < corps) return;
		if (/^(```|~~~)/.test(l)) code = !code;
		const t = !code && /^#{1,4} +(.+)/.exec(l);
		if (t && i > corps) titres.push({ titre: t[1].trim(), debut: i });
		else if (t) titres[0].titre = t[1].trim();
	});

	const vus = new Map<string, number>();
	return titres.flatMap(({ titre, debut }, k) => {
		const fin = (titres[k + 1]?.debut ?? lignes.length) - 1;
		const texte = lignes
			.slice(debut + (/^#/.test(lignes[debut]) ? 1 : 0), fin + 1)
			.join('\n')
			.trim();
		if (!texte) return [];
		const racine = `S-${slug(fichier.replace(/\.md$/, ''))}-${slug(titre)}`;
		const n = (vus.get(racine) ?? 0) + 1;
		vus.set(racine, n);
		return [
			{
				id: n > 1 ? `${racine}-${n}` : racine,
				page,
				titre,
				url: `${base}/${fichier}#L${debut + 1}-L${fin + 1}`,
				commit,
				texte
			}
		];
	});
}

/** Which sections the fact extraction must (re)read, given each section's content hash before and now. */
export function changements(avant: Record<string, string>, apres: Record<string, string>) {
	const ids = Object.keys(apres);
	return {
		aLire: ids.filter((id) => avant[id] !== apres[id]),
		inchangees: ids.filter((id) => avant[id] === apres[id]),
		supprimees: Object.keys(avant).filter((id) => !(id in apres))
	};
}

/** Pasted text → sections: one document per level-1 heading (« # Nom »). Pasted pages have no address to link to. */
export const coller = (texte: string): Section[] =>
	texte
		.split(/^(?=# )/m)
		.filter((doc) => doc.trim())
		.flatMap((doc, i) => decouper(`Document ${i + 1}.md`, doc, '', 'collé'))
		.map((s) => ({ ...s, url: '#' }));
