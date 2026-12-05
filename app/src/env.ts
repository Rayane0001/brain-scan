import { defineEnvVars } from '@sveltejs/kit/env';

const optionnel = (description: string) => ({ schema: (v: string | undefined) => v, description });

export const variables = defineEnvVars({
	ANTHROPIC_API_KEY: {
		// Optional on purpose: without a key the app runs and says on screen that the AI is not connected.
		schema: (valeur) => valeur || undefined,
		description: 'Server-side key of the model that routes free questions. Never sent to the browser.'
	},
	API_TOKEN: {
		// Optional: without it, only public views answer; a private view then refuses with 503.
		schema: (valeur) => valeur || undefined,
		description: 'Bearer token an external AI sends to read a view that is not public.'
	},
	RAPPEL_IA_BASE_URL: optionnel('Optional OpenAI-compatible base URL for recipient drafts'),
	RAPPEL_IA_CLE: optionnel('Optional key for the OpenAI-compatible provider'),
	RAPPEL_IA_MODELE: optionnel('Model name for the OpenAI-compatible provider'),
	RAPPEL_IA_TIMEOUT_MS: optionnel('Request timeout in ms for the OpenAI-compatible provider'),
	RAPPEL_IA_SANS_REFLEXION: optionnel('Set to 1 to disable thinking on compatible chat templates'),
	RAPPEL_IA_MAX_APPELS: optionnel('Max recipient drafting calls per server instance'),
	RAPPEL_LABO: optionnel('Set to 1 to open the advanced Rappel views (scenarios, AI lab, performance) outside dev')
});
