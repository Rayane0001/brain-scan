import { describe, expect, it } from 'vitest';
import { endpointCorrection } from './correction-url.ts';

describe('URL du brouillon de correction', () => {
	it('includes the active corpus, encoded for the query string', () => {
		expect(endpointCorrection('?corpus=nordia/été')).toBe('/api/v1/rappel/correction?corpus=nordia%2F%C3%A9t%C3%A9');
	});

	it('uses the server default when the page has no corpus query', () => {
		expect(endpointCorrection('')).toBe('/api/v1/rappel/correction?corpus=nordia');
	});
});
