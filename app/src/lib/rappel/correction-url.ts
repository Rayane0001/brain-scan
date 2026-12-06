export function endpointCorrection(recherche: string): string {
	const corpus = new URLSearchParams(recherche).get('corpus') ?? 'nordia';
	return `/api/v1/rappel/correction?corpus=${encodeURIComponent(corpus)}`;
}
