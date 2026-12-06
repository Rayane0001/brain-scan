export const comportement = (): ScrollBehavior =>
	matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/** Attachment: bring a block that just appeared into view. 'start' puts it at the top: it is the next thing to act on. */
export const visible = (block: ScrollLogicalPosition) => (element: Element) => {
	element.scrollIntoView({ block, behavior: comportement() });
};

/** Attachment: what just appeared closes a step, so the panel returns to its top, where the next step is shown. */
export const retourEnHaut = (element: Element) => {
	element.closest('aside')?.scrollTo({ top: 0, behavior: comportement() });
};
