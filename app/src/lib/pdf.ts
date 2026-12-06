/** The text of a PDF, read in the browser. pdf.js loads only when a PDF arrives: the page stays light otherwise. */
export async function textePdf(fichier: File): Promise<string> {
	const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
	pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
	const pdf = await pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()) }).promise;
	const pages: string[] = [];
	for (let i = 1; i <= pdf.numPages; i++) {
		const { items } = await (await pdf.getPage(i)).getTextContent();
		pages.push(items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join(''));
	}
	const texte = pages.join('\n').trim();
	// A scanned PDF is only images: say so rather than scan an empty page.
	if (!texte) throw new Error(`${fichier.name} ne contient pas de texte (PDF scanné ?) : collez son texte à la place.`);
	return texte;
}
