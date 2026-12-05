/** Attachment: bring a block that just appeared into view. 'start' puts it at the top: it is the next thing to act on. */
export const visible = (block: ScrollLogicalPosition) => (element: Element) => {
	const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
	element.scrollIntoView({ block, behavior: doux ? 'smooth' : 'auto' });
};
