import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	ANTHROPIC_API_KEY: {
		// Optional on purpose: without a key the app runs and says on screen that the AI is not connected.
		schema: (valeur) => valeur || undefined,
		description: 'Server-side key of the model that routes free questions. Never sent to the browser.'
	}
});
